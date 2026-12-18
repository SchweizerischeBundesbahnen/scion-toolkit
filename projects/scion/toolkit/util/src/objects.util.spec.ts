/*
 * Copyright (c) 2018-2026 Swiss Federal Railways
 *
 * This program and the accompanying materials are made
 * available under the terms of the Eclipse Public License 2.0
 * which is available at https://www.eclipse.org/legal/epl-2.0/
 *
 * SPDX-License-Identifier: EPL-2.0
 */

import {Objects} from './objects.util';

describe('Objects.keys', () => {

  it('should return keys', () => {
    const object = {key1: 'value1', key2: 'value2'};
    expect(Objects.keys(object)).toEqual(['key1', 'key2']);
  });

  it('should preserve data type of keys', () => {
    type Key = `key.${number}`;
    const object: Record<Key, string> = {'key.1': 'value1', 'key.2': 'value2'};
    expect(Objects.keys(object) satisfies Key[]).toEqual(['key.1', 'key.2']);
  });
});

describe('Objects.entries', () => {

  it('should return entries', () => {
    const object = {key1: 'value1', key2: 'value2'};
    expect(Objects.entries(object)).toEqual([['key1', 'value1'], ['key2', 'value2']]);
  });

  it('should preserve data type of keys', () => {
    type Key = `key.${number}`;
    const object: Record<Key, string> = {'key.1': 'value1', 'key.2': 'value2'};
    expect(Objects.entries(object) satisfies Array<[Key, string]>).toEqual([['key.1', 'value1'], ['key.2', 'value2']]);
  });
});

describe('Objects.toMatrixNotation', () => {

  it('should stringify an object to matrix notation', () => {
    const object = {key1: 'value1', key2: undefined, key3: 'value3', key4: null};
    expect(Objects.toMatrixNotation(object)).toEqual('key1=value1;key2=undefined;key3=value3;key4=null');
  });

  it('should stringify a Map to matrix notation', () => {
    const object = new Map().set('key1', 'value1').set('key2', undefined).set('key3', 'value3').set('key4', null);
    expect(Objects.toMatrixNotation(object)).toEqual('key1=value1;key2=undefined;key3=value3;key4=null');
  });

  it('should stringify `null` to matrix notation', () => {
    expect(Objects.toMatrixNotation(null)).toEqual('');
  });

  it('should stringify `undefined` to matrix notation', () => {
    expect(Objects.toMatrixNotation(undefined)).toEqual('');
  });
});

describe('Objects.isEqual', () => {

  it('should compare strings', () => {
    expect(Objects.isEqual('a', 'a')).toBe(true);
    expect(Objects.isEqual('a', 'b')).toBe(false);
    expect(Objects.isEqual('a', 'A')).toBe(false);
    expect(Objects.isEqual('a', 123)).toBe(false);
  });

  it('should compare booleans', () => {
    expect(Objects.isEqual(true, true)).toBe(true);
    expect(Objects.isEqual(true, false)).toBe(false);
    expect(Objects.isEqual(true, 'true')).toBe(false);
  });

  it('should compare numbers', () => {
    expect(Objects.isEqual(1, 1)).toBe(true);
    expect(Objects.isEqual(1, 2)).toBe(false);
    expect(Objects.isEqual(1, '1')).toBe(false);
  });

  it('should compare null and undefined', () => {
    expect(Objects.isEqual(null, null)).toBe(true);
    expect(Objects.isEqual(undefined, undefined)).toBe(true);
    expect(Objects.isEqual(null, undefined)).toBe(false);
  });

  it('should compare object literal', () => {
    expect(Objects.isEqual({}, {})).toBe(true);
    expect(Objects.isEqual({a: 'A', b: 'B'}, {a: 'A', b: 'B'})).toBe(true);
    expect(Objects.isEqual({a: 'A', b: 'B'}, {b: 'B', a: 'A'})).toBe(true);
    expect(Objects.isEqual({a: 'A', b: 'B', c: 'C'}, {b: 'B', a: 'A'})).toBe(false);
    expect(Objects.isEqual({a: 'A', b: 'BB'}, {b: 'B', a: 'A'})).toBe(false);
    expect(Objects.isEqual({a: {a1: 'A1', a2: 'A2'}, b: {b1: 'B1', b2: 'B2'}}, {a: {a1: 'A1', a2: 'A2'}, b: {b1: 'B1', b2: 'B2'}})).toBe(true);
    expect(Objects.isEqual({a: {a1: 'A1', a2: 'A2'}, b: {b1: 'B1', b2: 'B2'}}, {b: {b2: 'B2', b1: 'B1'}, a: {a2: 'A2', a1: 'A1'}})).toBe(true);
  });

  it('should compare Array', () => {
    expect(Objects.isEqual([], [])).toBe(true);
    expect(Objects.isEqual(['a1', 2, {a: 'A', b: 'B'}], ['a1', 2, {a: 'A', b: 'B'}])).toBe(true);
    expect(Objects.isEqual(['a1', 2, {a: 'A', b: 'B'}], [{a: 'A', b: 'B'}, 2, 'a1'])).toBe(false);
    expect(Objects.isEqual(['a1', 2, {a: 'A', b: 'B'}], [{a: 'A', b: 'B'}, 2, 'a1'], {ignoreArrayOrder: true})).toBe(true);
    expect(Objects.isEqual(['a1', 2, {a: 'A', b: 'B'}], [{a: 'A', b: 'B'}, 2])).toBe(false);
    expect(Objects.isEqual(['a1', 2, {a: 'A', b: 'B'}], ['a1', 2, {a: 'A'}])).toBe(false);
    expect(Objects.isEqual(['a1', 2, {a: 'A', b: 'B'}], ['a2', 2, {a: 'A', b: 'B'}])).toBe(false);
    expect(Objects.isEqual(['a1', 2, {a: 'A', b: 'B'}], ['a1', 2, {a: 'AA', b: 'B'}])).toBe(false);
    expect(Objects.isEqual(['a1', 2, ['A', 'B']], ['a1', 2, ['A', 'B']])).toBe(true);
    expect(Objects.isEqual(['a1', 2, ['A', 'B']], ['a1', 2, ['B', 'A']])).toBe(false);
    expect(Objects.isEqual(['a1', 2, ['A', 'B']], ['a1', 2, ['B', 'A']], {ignoreArrayOrder: true})).toBe(true);
  });

  it('should compare Map', () => {
    expect(Objects.isEqual(new Map(), new Map())).toBe(true);
    expect(Objects.isEqual(new Map().set('a', 'A').set('b', 'B'), new Map().set('a', 'A').set('b', 'B'))).toBe(true);
    expect(Objects.isEqual(new Map().set('a', 'A').set('b', 'B'), new Map().set('b', 'B').set('a', 'A'))).toBe(true);
    expect(Objects.isEqual(new Map().set('a', 'A').set('b', 'B').set('c', 'C'), new Map().set('b', 'B').set('a', 'A'))).toBe(false);
    expect(Objects.isEqual(new Map().set('a', 'A').set('b', 'BB'), new Map().set('b', 'B').set('a', 'A'))).toBe(false);
    expect(Objects.isEqual(new Map().set('a', new Map().set('a1', 'A1').set('a2', 'A2')).set('b', new Map().set('b1', 'B1').set('b2', 'B2')), new Map().set('a', new Map().set('a1', 'A1').set('a2', 'A2')).set('b', new Map().set('b1', 'B1').set('b2', 'B2')))).toBe(true);
    expect(Objects.isEqual(new Map().set('a', new Map().set('a1', 'A1').set('a2', 'A2')).set('b', new Map().set('b1', 'B1').set('b2', 'B2')), new Map().set('b', new Map().set('b2', 'B2').set('b1', 'B1')).set('a', new Map().set('a2', 'A2').set('a1', 'A1')))).toBe(true);
  });

  it('should compare Set', () => {
    expect(Objects.isEqual(new Set(), new Set())).toBe(true);
    expect(Objects.isEqual(new Set().add('a1').add(2).add({a: 'A', b: new Set().add('B')}), new Set().add('a1').add(2).add({a: 'A', b: new Set().add('B')}))).toBe(true);
    expect(Objects.isEqual(new Set().add('a1').add(2).add({a: 'A', b: new Set().add('B')}), new Set().add({a: 'A', b: new Set().add('B')}).add(2).add('a1'))).toBe(true);
    expect(Objects.isEqual(new Set().add('a1').add(2).add({a: 'A', b: new Set().add('B')}), new Set().add({a: 'A', b: new Set().add('B')}).add(2))).toBe(false);
    expect(Objects.isEqual(new Set().add('a1').add(2).add({a: 'A', b: new Set().add('B')}), new Set().add('a1').add(2).add({a: 'A'}))).toBe(false);
    expect(Objects.isEqual(new Set().add('a1').add(2).add({a: 'A', b: new Set().add('B')}), new Set().add('a2').add(2).add({a: 'A', b: new Set().add('B')}))).toBe(false);
    expect(Objects.isEqual(new Set().add('a1').add(2).add({a: 'A', b: new Set().add('B')}), new Set().add('a1').add(2).add({a: 'A', b: new Set().add('BB')}))).toBe(false);
    expect(Objects.isEqual(new Set().add('a1').add(2).add(new Set('A').add('B')), new Set().add('a1').add(2).add(new Set('A').add('B')))).toBe(true);
    expect(Objects.isEqual(new Set().add('a1').add(2).add(new Set().add('A').add('B')), new Set().add('a1').add(2).add(new Set().add('B').add('A')))).toBe(true);
  });
});
