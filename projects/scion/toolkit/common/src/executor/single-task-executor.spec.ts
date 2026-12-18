/*
 * Copyright (c) 2018-2026 Swiss Federal Railways
 *
 * This program and the accompanying materials are made
 * available under the terms of the Eclipse Public License 2.0
 * which is available at https://www.eclipse.org/legal/epl-2.0/
 *
 * SPDX-License-Identifier: EPL-2.0
 */

import {TestBed} from '@angular/core/testing';
import {firstValueFrom, Subject, timer} from 'rxjs';
import {SingleTaskExecutor} from './single-task-executor';

describe('SingleTaskExecutor', () => {

  it('should execute tasks in serial order', async () => {
    const executor = TestBed.runInInjectionContext(() => new SingleTaskExecutor());

    const completeTask1$ = new Subject<void>();
    const completeTask2$ = new Subject<void>();
    const executionLog = new Array<string>();

    // Submit task 1.
    const task1 = executor.submit(async () => {
      executionLog.push('task 1');
      await firstValueFrom(completeTask1$);
      return 'task 1 completed';
    });

    // Submit task 2.
    const task2 = executor.submit(async () => {
      executionLog.push('task 2');
      await firstValueFrom(completeTask2$);
      return 'task 2 completed';
    });

    // Submit task 3.
    const task3 = executor.submit(async () => {
      executionLog.push('task 3');
      return 'task 3 completed';
    });

    // Wait for task 1 to be executed.
    await firstValueFrom(timer(100));
    expect(executionLog).toEqual(['task 1']);
    await expectPending(task1);
    await expectPending(task2);
    await expectPending(task3);

    // Complete task 1.
    completeTask1$.next();
    await firstValueFrom(timer(100));
    expect(executionLog).toEqual(['task 1', 'task 2']);
    await expect(task1).resolves.toBe('task 1 completed');
    await expectPending(task2);
    await expectPending(task3);

    // Complete task 2.
    completeTask2$.next();
    await firstValueFrom(timer(100));
    expect(executionLog).toEqual(['task 1', 'task 2', 'task 3']);
    await expect(task1).resolves.toBe('task 1 completed');
    await expect(task2).resolves.toBe('task 2 completed');
    await expect(task3).resolves.toBe('task 3 completed');
  });

  it('should discard pending tasks when destroying the executor', async () => {
    const executor = new SingleTaskExecutor();

    const completeTask1$ = new Subject<void>();
    const executionLog = new Array<string>();

    // Submit task 1.
    const task1 = executor.submit(async () => {
      executionLog.push('task 1');
      await firstValueFrom(completeTask1$);
    });

    // Submit task 2.
    const task2 = executor.submit(async () => {
      executionLog.push('task 2');
    });

    // Wait for task 1 to be executed.
    await firstValueFrom(timer(100));
    expect(executionLog).toEqual(['task 1']);
    await expectPending(task1);
    await expectPending(task2);

    // Destroy injector.
    executor.destroy();

    // Complete task 1.
    completeTask1$.next();
    await firstValueFrom(timer(100));

    // Expect task 2 not to be executed.
    expect(executionLog).toEqual(['task 1']);
    await expect(task1).resolves.not.toThrow();
    await expectPending(task2);
  });
});

async function expectPending<T>(promise: Promise<T>): Promise<void> {
  const pending = Symbol('pending');
  const result = await Promise.race([promise, Promise.resolve(pending)]);
  expect(result).toBe(pending);
}
