/*
 * Copyright (c) 2018-2019 Swiss Federal Railways
 *
 * This program and the accompanying materials are made
 * available under the terms of the Eclipse Public License 2.0
 * which is available at https://www.eclipse.org/legal/epl-2.0/
 *
 *  SPDX-License-Identifier: EPL-2.0
 */

import {ComponentFixture, TestBed} from '@angular/core/testing';
import {Component, DestroyRef, ElementRef, inject, input, Renderer2, signal, Signal, viewChild} from '@angular/core';
import {By} from '@angular/platform-browser';
import {Dictionary} from '@scion/toolkit/util';
import {SciViewportComponent} from './viewport.component';
import {fromResize$} from '@scion/toolkit/observable';
import {ObserveCaptor} from '@scion/toolkit/testing';
import {map} from 'rxjs/operators';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';

describe('Viewport', () => {

  it('should show a vertical scrollbar on vertical overflow', async () => {
    const fixture = TestBed.createComponent(Testee1Component);
    fixture.componentRef.setInput('direction', 'column');
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'vertical'), '(1) vertical)').toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(1) horizonal)').toBe(false);

    component.onAdd();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'vertical'), '(2) vertical)').toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(2) horizonal)').toBe(false);

    component.onAdd();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'vertical'), '(3) vertical)').toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(3) horizonal)').toBe(false);

    component.onAdd();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'vertical'), '(4) vertical)').toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(4) horizonal)').toBe(false);

    component.onAdd();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'vertical'), '(5) vertical)').toBe(true);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(5) horizonal)').toBe(false);

    component.onAdd();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'vertical'), '(6) vertical)').toBe(true);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(6) horizonal)').toBe(false);

    component.onRemove();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'vertical'), '(7) vertical)').toBe(true);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(7) horizonal)').toBe(false);

    component.onRemove();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'vertical'), '(8) vertical)').toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(8) horizonal)').toBe(false);

    component.onRemove();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'vertical'), '(9) vertical)').toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(9) horizonal)').toBe(false);

    component.onRemove();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'vertical'), '(10) vertical)').toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(10) horizonal)').toBe(false);

    component.onRemove();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'vertical'), '(11) vertical)').toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(11) horizonal)').toBe(false);
  });

  it('should show a horizontal scrollbar on horizontal overflow', async () => {
    const fixture = TestBed.createComponent(Testee1Component);
    fixture.componentRef.setInput('direction', 'row');
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(1) horizonal)').toBe(false);
    expect(isScrollbarVisible(fixture, 'vertical'), '(1) vertical)').toBe(false);

    component.onAdd();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(2) horizonal)').toBe(false);
    expect(isScrollbarVisible(fixture, 'vertical'), '(2) vertical)').toBe(false);

    component.onAdd();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(3) horizonal)').toBe(false);
    expect(isScrollbarVisible(fixture, 'vertical'), '(3) vertical)').toBe(false);

    component.onAdd();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(4) horizonal)').toBe(false);
    expect(isScrollbarVisible(fixture, 'vertical'), '(4) vertical)').toBe(false);

    component.onAdd();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(5) horizonal)').toBe(true);
    expect(isScrollbarVisible(fixture, 'vertical'), '(5) vertical)').toBe(false);

    component.onAdd();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(6) horizonal)').toBe(true);
    expect(isScrollbarVisible(fixture, 'vertical'), '(6) vertical)').toBe(false);

    component.onRemove();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(7) horizonal)').toBe(true);
    expect(isScrollbarVisible(fixture, 'vertical'), '(7) vertical)').toBe(false);

    component.onRemove();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(8) horizonal)').toBe(false);
    expect(isScrollbarVisible(fixture, 'vertical'), '(8) vertical)').toBe(false);

    component.onRemove();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(9) horizonal)').toBe(false);
    expect(isScrollbarVisible(fixture, 'vertical'), '(9) vertical)').toBe(false);

    component.onRemove();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(10) horizonal)').toBe(false);
    expect(isScrollbarVisible(fixture, 'vertical'), '(10) vertical)').toBe(false);

    component.onRemove();
    await flushChanges(fixture);
    expect(isScrollbarVisible(fixture, 'horizontal'), '(11) horizonal)').toBe(false);
    expect(isScrollbarVisible(fixture, 'vertical'), '(11) vertical)').toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.flex: '1 1 0', content.height: '0'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
    });
    component.setStyle('sci-viewport', {
      'flex': '1 1 0',
    });
    component.setStyle('viewport-content', {
      'height': '0',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.flex: '1 1 0', content.height: '150px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
    });
    component.setStyle('sci-viewport', {
      'flex': '1 1 0',
    });
    component.setStyle('viewport-content', {
      'height': '150px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.flex: '1 1 0', content.height: '300px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
    });
    component.setStyle('sci-viewport', {
      'flex': '1 1 0',
    });
    component.setStyle('viewport-content', {
      'height': '300px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.flex: '1 1 0', content.height: '600px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
    });
    component.setStyle('sci-viewport', {
      'flex': '1 1 0',
    });
    component.setStyle('viewport-content', {
      'height': '600px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(true);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.flex: '0 1 auto', content.height: '0'] => expect viewport height to be 0`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
      'height': '100%',
    });
    component.setStyle('sci-viewport', {
      'flex': '0 1 auto',
    });
    component.setStyle('viewport-content', {
      'height': '0',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 0}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.flex: '0 1 auto', content.height: '150px'] => expect viewport height to be 150px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
      'height': '100%',
    });
    component.setStyle('sci-viewport', {
      'flex': '0 1 auto',
    });
    component.setStyle('viewport-content', {
      'height': '150px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 150}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.flex: '0 1 auto', content.height: '300px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
      'height': '100%',
    });
    component.setStyle('sci-viewport', {
      'flex': '0 1 auto',
    });
    component.setStyle('viewport-content', {
      'height': '300px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.flex: '0 1 auto', content.height: '600px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
      'height': '100%',
    });
    component.setStyle('sci-viewport', {
      'flex': '0 1 auto',
    });
    component.setStyle('viewport-content', {
      'height': '600px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(true);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.flex: 'auto', content.height: '0'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
    });
    component.setStyle('sci-viewport', {
      'flex': 'auto',
    });
    component.setStyle('viewport-content', {
      'height': '0',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.flex: 'auto', content.height: '150px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
    });
    component.setStyle('sci-viewport', {
      'flex': 'auto',
    });
    component.setStyle('viewport-content', {
      'height': '150px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.flex: 'auto', content.height: '300px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
    });
    component.setStyle('sci-viewport', {
      'flex': 'auto',
    });
    component.setStyle('viewport-content', {
      'height': '300px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.flex: 'auto', content.height: '600px'] => expect viewport height to be 600px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
    });
    component.setStyle('sci-viewport', {
      'flex': 'auto',
    });
    component.setStyle('viewport-content', {
      'height': '600px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 600}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container1.height: '300px', container2.overflow: 'hidden', viewport.flex: 'auto', content.height: '0'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
      'overflow': 'hidden',
    });
    component.setStyle('sci-viewport', {
      'flex': 'auto',
    });
    component.setStyle('viewport-content', {
      'height': '0',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container1.height: '300px', container2.overflow: 'hidden', viewport.flex: 'auto', content.height: '150px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
      'overflow': 'hidden',
    });
    component.setStyle('sci-viewport', {
      'flex': 'auto',
    });
    component.setStyle('viewport-content', {
      'height': '150px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container1.height: '300px', container2.overflow: 'hidden', viewport.flex: 'auto', content.height: '300px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
      'overflow': 'hidden',
    });
    component.setStyle('sci-viewport', {
      'flex': 'auto',
    });
    component.setStyle('viewport-content', {
      'height': '300px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container1.height: '300px', container2.overflow: 'hidden', viewport.flex: 'auto', content.height: '600px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
      'overflow': 'hidden',
    });
    component.setStyle('sci-viewport', {
      'flex': 'auto',
    });
    component.setStyle('viewport-content', {
      'height': '600px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(true);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container1.height: '300px', container2.height: '100%', viewport.flex: 'auto', content.height: '0'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
      'height': '100%',
    });
    component.setStyle('sci-viewport', {
      'flex': 'auto',
    });
    component.setStyle('viewport-content', {
      'height': '0',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container1.height: '300px', container2.height: '100%', viewport.flex: 'auto', content.height: '150px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
      'height': '100%',
    });
    component.setStyle('sci-viewport', {
      'flex': 'auto',
    });
    component.setStyle('viewport-content', {
      'height': '150px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container1.height: '300px', container2.height: '100%', viewport.flex: 'auto', content.height: '300px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
      'height': '100%',
    });
    component.setStyle('sci-viewport', {
      'flex': 'auto',
    });
    component.setStyle('viewport-content', {
      'height': '300px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container1.height: '300px', container2.height: '100%', viewport.flex: 'auto', content.height: '600px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
      'height': '100%',
    });
    component.setStyle('sci-viewport', {
      'flex': 'auto',
    });
    component.setStyle('viewport-content', {
      'height': '600px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(true);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.max-height: '100%', content.height: '0'] => expect viewport height to be 0`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {});
    component.setStyle('container2', {
      'height': '300px',
    });
    component.setStyle('sci-viewport', {
      'max-height': '100%',
    });
    component.setStyle('viewport-content', {
      'height': '0',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 0}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.max-height: '100%', content.height: '150px'] => expect viewport height to be 150px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {});
    component.setStyle('container2', {
      'height': '300px',
    });
    component.setStyle('sci-viewport', {
      'max-height': '100%',
    });
    component.setStyle('viewport-content', {
      'height': '150px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 150}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.max-height: '100%', content.height: '350px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {});
    component.setStyle('container2', {
      'height': '300px',
    });
    component.setStyle('sci-viewport', {
      'max-height': '100%',
    });
    component.setStyle('viewport-content', {
      'height': '300px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [container.height: '300px', viewport.max-height: '100%', content.height: '600px'] => expect viewport height to be 300px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {});
    component.setStyle('container2', {
      'height': '300px',
    });
    component.setStyle('sci-viewport', {
      'max-height': '100%',
    });
    component.setStyle('viewport-content', {
      'height': '600px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(true);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it(`should fill up available space [content.height: '600px'] => expect viewport height to be 600px`, async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {});
    component.setStyle('container2', {});
    component.setStyle('sci-viewport', {});
    component.setStyle('viewport-content', {
      'height': '600px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 600}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(false);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it('should allow to scroll if setting a min-height', async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {});
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'overflow': 'auto',
      'max-height': '200px',
    });
    component.setStyle('sci-viewport', {
      'flex': '1 1 0',
      'min-height': '150px',
    });
    component.setStyle('viewport-content', {
      'height': '600px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 150}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(true);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it('should allow to scroll if setting a min-height even when the scrollable container becomes smaller than this min-height', async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {});
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'overflow': 'auto',
      'max-height': '100px',
    });
    component.setStyle('sci-viewport', {
      'flex': '1 1 0',
      'min-height': '150px',
    });
    component.setStyle('viewport-content', {
      'height': '600px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 150}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(true);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);
  });

  it('should not expand the viewport to the right when displaying wide content', async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'grid', // happens only if using a CSS grid layout and if not setting 'grid-template-columns' to '100%'
      'width': '500px',
      'height': '300px',
      'grid-template-rows': '100%',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
    });
    component.setStyle('sci-viewport', {
      'flex': 'auto',
    });
    component.setStyle('viewport-content', {
      'height': '9000px',
      'width': '9000px',
    });
    await flushChanges(fixture);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300, width: 500}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(true);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(true);
  });

  it('should stretch the viewport client\'s `DIV` (direct child of the internal viewport element) to the effective height of its content (tests that no `min-height` is set, so that the viewport\'s `scrollHeight` corresponds to the viewport client height)', async () => {
    const fixture = TestBed.createComponent(Testee2Component);
    fixture.autoDetectChanges();
    const component = fixture.componentInstance;

    component.setStyle('container1', {
      'display': 'flex',
      'flex-direction': 'column',
      'height': '300px',
    });
    component.setStyle('container2', {
      'display': 'flex',
      'flex-direction': 'column',
      'flex': 'auto',
    });
    component.setStyle('sci-viewport', {
      'flex': '1 1 0',
    });
    component.setStyle('viewport-content', {
      'height': '600px',
    });
    await flushChanges(fixture);

    const viewportClientSizeCaptor = new ObserveCaptor<DOMRect>();
    fromResize$(component.viewport().viewportClientElement)
      .pipe(
        map(() => component.viewport().viewportClientElement.getBoundingClientRect()),
        takeUntilDestroyed(TestBed.inject(DestroyRef)), // unsubscribe to avoid `ResizeObserver loop limit exceeded` error
      )
      .subscribe(viewportClientSizeCaptor);

    expect(getSize(fixture, 'sci-viewport')).toEqual(expect.objectContaining({height: 300}));
    expect(getSize(fixture, 'div.viewport-client')).toEqual(expect.objectContaining({height: 600}));
    expect(isScrollbarVisible(fixture, 'vertical')).toBe(true);
    expect(isScrollbarVisible(fixture, 'horizontal')).toBe(false);

    await viewportClientSizeCaptor.waitUntilEmitCount(1);
    expect(viewportClientSizeCaptor.getLastValue()).toEqual(expect.objectContaining({height: 600}));
    expect(component.viewport().scrollHeight).toEqual(600);
  });

  describe('computeOffset', () => {

    it('should compute offset of element inside viewport', () => {
      const fixture = TestBed.createComponent(Testee3Component);
      fixture.autoDetectChanges();
      const component = fixture.componentInstance;
      expect(component.viewportComponent().computeOffset(component.insideViewportElement(), 'left')).toEqual(0);
      expect(component.viewportComponent().computeOffset(component.insideViewportElement(), 'top')).toEqual(0);

      component.setStyle(component.insideViewportElement(), {'position': 'relative'});
      component.moveElement(component.insideViewportElement(), {x: 100, y: 200});
      expect(component.viewportComponent().computeOffset(component.insideViewportElement(), 'left')).toEqual(100);
      expect(component.viewportComponent().computeOffset(component.insideViewportElement(), 'top')).toEqual(200);
    });

    it('should compute offset relative to viewport boundaries', () => {
      const fixture = TestBed.createComponent(Testee3Component);
      fixture.autoDetectChanges();
      const component = fixture.componentInstance;
      expect(component.viewportComponent().computeOffset(component.insideViewportElement(), 'left')).toEqual(0);
      expect(component.viewportComponent().computeOffset(component.insideViewportElement(), 'top')).toEqual(0);

      component.setStyle(component.viewportElement(), {'position': 'relative'});
      component.moveElement(component.viewportElement(), {x: 100, y: 200});
      expect(component.viewportComponent().computeOffset(component.insideViewportElement(), 'left')).toEqual(0);
      expect(component.viewportComponent().computeOffset(component.insideViewportElement(), 'top')).toEqual(0);
    });

    it('should return `null` when computing the offset of an element not contained in the viewport', () => {
      const fixture = TestBed.createComponent(Testee3Component);
      fixture.autoDetectChanges();
      const component = fixture.componentInstance;
      expect(component.viewportComponent().computeOffset(component.beforeViewportElement(), 'left')).toBeNull();
    });

    it('should return `null` when computing the offset for an element whose effective `display` style resolves to `none`.', () => {
      const fixture = TestBed.createComponent(Testee3Component);
      fixture.autoDetectChanges();
      const component = fixture.componentInstance;
      component.setStyle(component.insideViewportElement(), {'display': 'none'});
      expect(component.viewportComponent().computeOffset(component.insideViewportElement(), 'left')).toBeNull();
    });
  });

  describe('isElementInView', () => {

    it('should determine whether element is in view (1/2)', () => {
      const fixture = TestBed.createComponent(Testee3Component);
      fixture.autoDetectChanges();
      const component = fixture.componentInstance;
      component.setStyle(component.viewportElement(), {
        'width': '100px',
        'height': '100px',
      });
      // when element is smaller than viewport
      component.setStyle(component.insideViewportElement(), {
        'width': '99px',
        'height': '99px',
      });
      // then expect element to be in viewport
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(true);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(true);

      // when element has equal viewport size
      component.setStyle(component.insideViewportElement(), {
        'width': '100px',
        'height': '100px',
      });
      // then expect element to be in viewport
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(true);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(true);

      // when element is larger than viewport
      component.setStyle(component.insideViewportElement(), {
        'width': '101px',
        'height': '101px',
      });
      // then expect element to be partially in viewport
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(false);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(true);
    });

    it('should determine whether element is in view (2/2)', () => {
      const fixture = TestBed.createComponent(Testee3Component);
      fixture.autoDetectChanges();
      const component = fixture.componentInstance;
      component.setStyle(component.viewportElement(), {
        'width': '100px',
        'height': '100px',
      });
      component.setStyle(component.insideViewportElement(), {
        'position': 'relative',
        'width': '100px',
        'height': '100px',
      });
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(true);

      // when element overlaps on top
      component.moveElement(component.insideViewportElement(), {x: 0, y: -50});
      // then expect element to be in the viewport (native viewport only overflows on the right or bottom)
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(true);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(true);

      // when element overlaps on top right
      component.moveElement(component.insideViewportElement(), {x: 50, y: -50});
      // then expect element to be partially in viewport
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(false);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(true);

      // when element overlaps on right
      component.moveElement(component.insideViewportElement(), {x: 50, y: 0});
      // then expect element to be partially in viewport
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(false);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(true);

      // when element overlaps on bottom right
      component.moveElement(component.insideViewportElement(), {x: 50, y: 50});
      // then expect element to be partially in viewport
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(false);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(true);

      // when element overlaps on bottom
      component.moveElement(component.insideViewportElement(), {x: 0, y: 50});
      // then expect element to be partially in viewport
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(false);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(true);

      // when element overlaps on bottom left
      component.moveElement(component.insideViewportElement(), {x: -50, y: 50});
      // then expect element to be partially in viewport
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(false);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(true);

      // when element overlaps on left
      component.moveElement(component.insideViewportElement(), {x: -50, y: 0});
      // then expect element to be in the viewport (native viewport only overflows on the right or bottom)
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(true);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(true);

      // when element overlaps on top left
      component.moveElement(component.insideViewportElement(), {x: -50, y: -50});
      // then expect element to be in the viewport (native viewport only overflows on the right or bottom)
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(true);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(true);

      // when element is outside viewport
      component.moveElement(component.insideViewportElement(), {x: 150, y: 150});
      // then expect element to not be in viewport
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(false);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(false);
    });

    it('should return `false` for an element not contained in the viewport', () => {
      const fixture = TestBed.createComponent(Testee3Component);
      fixture.autoDetectChanges();
      const component = fixture.componentInstance;
      expect(component.viewportComponent().isElementInView(component.beforeViewportElement(), 'full')).toBe(false);
      expect(component.viewportComponent().isElementInView(component.beforeViewportElement(), 'partial')).toBe(false);
    });

    it('should return `null` for an element whose effective `display` style resolves to `none`', () => {
      const fixture = TestBed.createComponent(Testee3Component);
      fixture.autoDetectChanges();
      const component = fixture.componentInstance;
      component.setStyle(component.insideViewportElement(), {'display': 'none'});
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(false);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(false);
    });

    describe('viewport contains elements with a decimal element width', () => {

      it('should report all elements to be in the viewport if the viewport does not overflow (1/2)', async () => {
        const fixture = TestBed.createComponent(ElementDecimalSizeTestComponent);
        fixture.autoDetectChanges();
        const component = fixture.componentInstance;
        await flushChanges(fixture);

        component.setElement2Width(100.5);

        // Set width of element-1 to 100.4 pixel
        component.setElement1Width(100.4);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element1(), 'full'), 'isElementInView(element-1) (A)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (A)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (A)').toBe(false);

        // Set width of element-1 to 100.5 pixel
        component.setElement1Width(100.5);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element1(), 'full'), 'isElementInView(element-1) (B)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (B)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (B)').toBe(false);

        // Set width of element-1 to 100.6 pixel
        component.setElement1Width(100.6);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element1(), 'full'), 'isElementInView(element-1) (C)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (C)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (C)').toBe(false);
      });

      it('should report all elements to be in the viewport if the viewport does not overflow (2/2)', async () => {
        const fixture = TestBed.createComponent(ElementDecimalSizeTestComponent);
        fixture.autoDetectChanges();
        const component = fixture.componentInstance;
        await flushChanges(fixture);

        component.setElement1Width(100.5);

        // Set width of element-2 to 100.4 pixel
        component.setElement2Width(100.4);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element1(), 'full'), 'isElementInView(element-1) (A)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (A)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (A)').toBe(false);

        // Set width of element-2 to 100.5 pixel
        component.setElement2Width(100.5);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element1(), 'full'), 'isElementInView(element-1) (B)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (B)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (B)').toBe(false);

        // Set width of element-2 to 100.6 pixel
        component.setElement2Width(100.6);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element1(), 'full'), 'isElementInView(element-1) (C)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (C)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (C)').toBe(false);
      });

      it('should detect overflow if overlapping 0.5 pixels or more', async () => {
        const fixture = TestBed.createComponent(ElementDecimalSizeTestComponent);
        fixture.autoDetectChanges();
        const component = fixture.componentInstance;
        await flushChanges(fixture);

        // Set fixed viewport width
        (fixture.debugElement.nativeElement as HTMLElement).style.width = '300px';
        await flushChanges(fixture);

        // Set fixed width for element 1
        component.setElement1Width(100);

        // Set width of element-2 to 200 pixel
        component.setElement2Width(200.0);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (A)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'partial'), 'isElementInView(element-2) (A)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (A)').toBe(false);
        expect(isScrollbarVisible(fixture, 'vertical'), 'scrollbar (A)').toBe(false);

        // Set width of element-2 to 200.4 pixel
        component.setElement2Width(200.4);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (B)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'partial'), 'isElementInView(element-2) (B)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (A)').toBe(false);
        expect(isScrollbarVisible(fixture, 'vertical'), 'scrollbar (A)').toBe(false);

        // Set width of element-2 to 200.5 pixel
        component.setElement2Width(200.5);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (C)').toBe(false);
        expect(component.viewportComponent().isElementInView(component.element2(), 'partial'), 'isElementInView(element-2) (C)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (A)').toBe(true);
        expect(isScrollbarVisible(fixture, 'vertical'), 'scrollbar (A)').toBe(false);
      });
    });

    describe('viewport contains elements with a decimal element height', () => {

      it('should report all elements to be in the viewport if the viewport does not overflow (1/2)', async () => {
        const fixture = TestBed.createComponent(ElementDecimalSizeTestComponent);
        fixture.autoDetectChanges();
        fixture.componentRef.setInput('columnLayout', true);
        const component = fixture.componentInstance;
        await flushChanges(fixture);

        component.setElement2Height(100.5);

        // Set height of element-1 to 100.4 pixel
        component.setElement1Height(100.4);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element1(), 'full'), 'isElementInView(element-1) (A)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (A)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (A)').toBe(false);

        // Set height of element-1 to 100.5 pixel
        component.setElement1Height(100.5);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element1(), 'full'), 'isElementInView(element-1) (B)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (B)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (B)').toBe(false);

        // Set height of element-1 to 100.6 pixel
        component.setElement1Height(100.6);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element1(), 'full'), 'isElementInView(element-1) (C)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (C)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (C)').toBe(false);
      });

      it('should report all elements to be in the viewport if the viewport does not overflow (2/2)', async () => {
        const fixture = TestBed.createComponent(ElementDecimalSizeTestComponent);
        fixture.autoDetectChanges();
        fixture.componentRef.setInput('columnLayout', true);
        const component = fixture.componentInstance;
        await flushChanges(fixture);

        component.setElement1Height(100.5);

        // Set height of element-2 to 100.4 pixel
        component.setElement2Height(100.4);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element1(), 'full'), 'isElementInView(element-1) (A)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (A)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (A)').toBe(false);

        // Set height of element-2 to 100.5 pixel
        component.setElement2Height(100.5);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element1(), 'full'), 'isElementInView(element-1) (B)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (B)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (B)').toBe(false);

        // Set height of element-2 to 100.6 pixel
        component.setElement2Height(100.6);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element1(), 'full'), 'isElementInView(element-1) (C)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (C)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (C)').toBe(false);
      });

      it('should detect overflow if overlapping 0.5 pixels or more', async () => {
        const fixture = TestBed.createComponent(ElementDecimalSizeTestComponent);
        fixture.autoDetectChanges();
        fixture.componentRef.setInput('columnLayout', true);
        const component = fixture.componentInstance;
        await flushChanges(fixture);

        // Set fixed viewport height
        (fixture.debugElement.nativeElement as HTMLElement).style.height = '300px';
        await flushChanges(fixture);

        // Set fixed height for element 1
        component.setElement1Height(100);

        // Set height of element-2 to 200 pixel
        component.setElement2Height(200.0);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (A)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'partial'), 'isElementInView(element-2) (A)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (A)').toBe(false);
        expect(isScrollbarVisible(fixture, 'vertical'), 'scrollbar (A)').toBe(false);

        // Set height of element-2 to 200.4 pixel
        component.setElement2Height(200.4);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (B)').toBe(true);
        expect(component.viewportComponent().isElementInView(component.element2(), 'partial'), 'isElementInView(element-2) (B)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (A)').toBe(false);
        expect(isScrollbarVisible(fixture, 'vertical'), 'scrollbar (A)').toBe(false);

        // Set height of element-2 to 200.5 pixel
        component.setElement2Height(200.5);
        await flushChanges(fixture);
        expect(component.viewportComponent().isElementInView(component.element2(), 'full'), 'isElementInView(element-2) (C)').toBe(false);
        expect(component.viewportComponent().isElementInView(component.element2(), 'partial'), 'isElementInView(element-2) (C)').toBe(true);
        expect(isScrollbarVisible(fixture, 'horizontal'), 'scrollbar (A)').toBe(false);
        expect(isScrollbarVisible(fixture, 'vertical'), 'scrollbar (A)').toBe(true);
      });
    });
  });

  describe('scrollIntoView', () => {

    it('should scroll element into view horizontally', () => {
      const fixture = TestBed.createComponent(Testee3Component);
      fixture.autoDetectChanges();
      const component = fixture.componentInstance;
      component.setStyle(component.viewportElement(), {
        'width': '100px',
        'height': '100px',
      });
      component.setStyle(component.insideViewportElement(), {
        'position': 'relative',
        'width': '100px',
        'height': '100px',
        'left': '250px',
      });
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(false);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(false);

      // when scrolling element into view
      component.viewportComponent().scrollIntoView(component.insideViewportElement(), 0);
      // then expect element to be in view
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(true);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(true);
    });

    it('should scroll element into view vertically', () => {
      const fixture = TestBed.createComponent(Testee3Component);
      fixture.autoDetectChanges();
      const component = fixture.componentInstance;
      component.setStyle(component.viewportElement(), {
        'width': '100px',
        'height': '100px',
      });
      component.setStyle(component.insideViewportElement(), {
        'position': 'relative',
        'width': '100px',
        'height': '100px',
        'top': '250px',
      });
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(false);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(false);

      // when scrolling element into view
      component.viewportComponent().scrollIntoView(component.insideViewportElement(), 0);
      // then expect element to be in view
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'full')).toBe(true);
      expect(component.viewportComponent().isElementInView(component.insideViewportElement(), 'partial')).toBe(true);
    });

    it('ignore element not contained in the viewport', () => {
      const fixture = TestBed.createComponent(Testee3Component);
      fixture.autoDetectChanges();
      const component = fixture.componentInstance;

      expect(() => component.viewportComponent().scrollIntoView(component.beforeViewportElement())).not.toThrow();
    });

    it('ignore element if its effective `display` style resolves to `none`', () => {
      const fixture = TestBed.createComponent(Testee3Component);
      fixture.autoDetectChanges();
      const component = fixture.componentInstance;

      component.setStyle(component.insideViewportElement(), {'display': 'none'});
      expect(() => component.viewportComponent().scrollIntoView(component.insideViewportElement())).not.toThrow();
    });
  });

  function isScrollbarVisible(fixture: ComponentFixture<any>, scrollbar: 'vertical' | 'horizontal'): boolean {
    const scrollbarElement = fixture.debugElement.query(By.css(`sci-scrollbar.${scrollbar}`)).nativeElement as HTMLElement;
    return scrollbarElement.classList.contains('overflow');
  }

  function getSize(fixture: ComponentFixture<any>, selector: string): Readonly<DOMRect> {
    const viewportElement = fixture.debugElement.query(By.css(selector)).nativeElement as HTMLElement;
    return viewportElement.getBoundingClientRect();
  }
});

@Component({
  selector: 'spec-testee-1',
  template: `
    <sci-viewport>
      <div class="container" [class.row]="direction() === 'row'" [class.column]="direction() === 'column'">
        @for (element of elements(); track $index) {
          <button (click)="onRemove()">Remove element</button>
        }
      </div>
    </sci-viewport>
    <button (click)="onAdd()">Add element</button>
  `,
  styles: [`
    sci-viewport {
      height: 300px;
      width: 300px;
      background-color: cornflowerblue;
    }

    div.container.row {
      display: flex;
      flex-direction: row;
    }

    div.container.row button {
      width: 100px;
    }

    div.container.column {
      display: flex;
      flex-direction: column;
    }

    div.container.column button {
      height: 100px;
    }
  `],
  imports: [
    SciViewportComponent,
  ],
})
class Testee1Component {

  public readonly direction = input.required<'row' | 'column'>();

  protected elements = signal<null[]>([]);

  public onRemove(): void {
    this.elements.update(elements => elements.slice(0, -1));
  }

  public onAdd(): void {
    this.elements.update(elements => [...elements, null]);
  }
}

@Component({
  selector: 'spec-testee-2',
  template: `
    <div #container1 class="container1">
      <div #container2>
        <sci-viewport class="container2">
          <div class="content" #content></div>
        </sci-viewport>
      </div>
    </div>
  `,
  styles: [`
    sci-viewport {
      background-color: lightgray;
    }

    div.content {
      background-color: #ffefbe;
    }
  `],
  imports: [SciViewportComponent],
})
class Testee2Component {

  private readonly _renderer = inject(Renderer2);

  private readonly _viewportElement: Signal<ElementRef<HTMLElement>> = viewChild.required(SciViewportComponent, {read: ElementRef});
  private readonly _container1: Signal<ElementRef<HTMLElement>> = viewChild.required('container1', {read: ElementRef});
  private readonly _container2: Signal<ElementRef<HTMLElement>> = viewChild.required('container2', {read: ElementRef});
  private readonly _contentElement: Signal<ElementRef<HTMLElement>> = viewChild.required('content', {read: ElementRef});

  public readonly viewport = viewChild.required(SciViewportComponent);

  public setStyle(selector: 'viewport-content' | 'sci-viewport' | 'container1' | 'container2', style: Dictionary): void {
    const element = this.resolveElement(selector);
    Object.keys(style).forEach(key => this._renderer.setStyle(element, key, style[key]));
  }

  private resolveElement(selector: 'viewport-content' | 'sci-viewport' | 'container1' | 'container2'): HTMLElement {
    switch (selector) {
      case 'viewport-content':
        return this._contentElement().nativeElement;
      case 'sci-viewport':
        return this._viewportElement().nativeElement;
      case 'container1':
        return this._container1().nativeElement;
      case 'container2':
        return this._container2().nativeElement;
    }
  }
}

@Component({
  selector: 'spec-testee-3',
  template: `
    <div #before_viewport></div>
    <sci-viewport>
      <div #inside_viewport></div>
    </sci-viewport>
  `,
  styles: [`
    sci-viewport {
      height: 100px;
      width: 100px;
      background-color: grey;
    }

    div {
      width: 100px;
      height: 100px;
      background-color: cornflowerblue;
    }
  `],
  imports: [SciViewportComponent],
})
class Testee3Component {

  private readonly _renderer = inject(Renderer2);

  public readonly viewportComponent = viewChild.required(SciViewportComponent);
  public readonly viewportElement: Signal<ElementRef<HTMLElement>> = viewChild.required(SciViewportComponent, {read: ElementRef});
  public readonly beforeViewportElement: Signal<ElementRef<HTMLElement>> = viewChild.required('before_viewport', {read: ElementRef});
  public readonly insideViewportElement: Signal<ElementRef<HTMLElement>> = viewChild.required('inside_viewport', {read: ElementRef});

  public moveElement(element: ElementRef<HTMLElement>, coordinates: {x: number; y: number}): void {
    this.setStyle(element, {
      'left': `${coordinates.x}px`,
      'top': `${coordinates.y}px`,
    });
  }

  public setStyle(element: ElementRef<HTMLElement>, style: Dictionary): void {
    Object.keys(style).forEach(key => this._renderer.setStyle(element.nativeElement, key, style[key]));
  }
}

/**
 * Renders a viewport that contains two elements, either aligned in a row or a column,
 * controlled via 'columnLayout' input property. The viewport is sized according to its
 * content width and height.
 */
@Component({
  selector: 'spec-decimal-element-size',
  template: `
    <sci-viewport>
      <div class="element" #element1></div>
      <div class="element" #element2></div>
    </sci-viewport>
  `,
  styles: [`
    :host {
      display: flex;
      height: 100px;
    }

    :host.column-layout {
      flex-direction: column;
      height: unset;
      width: 100px;
    }

    sci-viewport {
      flex: initial;
      background-color: grey;
    }

    div.element {
      width: 100px;
      height: 100px;
    }

    sci-viewport::part(content) {
      display: flex;
      background-color: cornflowerblue;
    }

    :host.column-layout sci-viewport::part(content) {
      flex-direction: column;
    }
  `],
  host: {
    '[class.column-layout]': 'this.columnLayout()',
  },
  imports: [SciViewportComponent],
})
class ElementDecimalSizeTestComponent {

  private readonly _renderer = inject(Renderer2);

  public readonly columnLayout = input(false);

  public readonly viewportComponent = viewChild.required(SciViewportComponent);
  public readonly element1: Signal<ElementRef<HTMLElement>> = viewChild.required('element1', {read: ElementRef});
  public readonly element2: Signal<ElementRef<HTMLElement>> = viewChild.required('element2', {read: ElementRef});

  public setElement1Width(px: number): void {
    this.setStyle(this.element1(), {
      'font-size': '1px',
      'width': `${px}em`, // set width as `em` to bypass CSS limitation to set decimal pixel values
    });
  }

  public setElement2Width(px: number): void {
    this.setStyle(this.element2(), {
      'font-size': '1px',
      'width': `${px}em`, // set width as `em` to bypass CSS limitation to set decimal pixel values
    });
  }

  public setElement1Height(px: number): void {
    this.setStyle(this.element1(), {
      'font-size': '1px',
      'height': `${px}em`, // set height as `em` to bypass CSS limitation to set decimal pixel values
    });
  }

  public setElement2Height(px: number): void {
    this.setStyle(this.element2(), {
      'font-size': '1px',
      'height': `${px}em`, // set height as `em` to bypass CSS limitation to set decimal pixel values
    });
  }

  public setStyle(element: ElementRef<HTMLElement>, style: Dictionary): void {
    Object.keys(style).forEach(key => this._renderer.setStyle(element.nativeElement, key, style[key]));
  }
}

/**
 * Triggers a change detection cycle and waits for the scrollbar to be rendered.
 */
export async function flushChanges(fixture: ComponentFixture<any>): Promise<void> {
  fixture.detectChanges();

  // Wait until the browser reported the dimension change.
  await awaitRenderCycles(2);
  // Wait for the scrollbar to be rendered.
  await awaitRenderCycles(2);
}

async function awaitRenderCycles(renderCyclesToWait: number = 2): Promise<void> {
  if (renderCyclesToWait === 0) {
    return Promise.resolve();
  }

  return new Promise(resolve => {
    requestAnimationFrame(() => void awaitRenderCycles(renderCyclesToWait - 1).then(() => resolve()));
  });
}
