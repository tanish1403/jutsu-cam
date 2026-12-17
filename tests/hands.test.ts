import { expect, test } from 'vitest';
import { toHandInputs } from '../src/tracking/hands';

const cat = (categoryName: string) => ({ categoryName, score: 0.9, index: 0, displayName: '' });

test('maps landmarks and handedness for each detected hand', () => {
  const lmA = [{ x: 0.1, y: 0.2, z: 0, visibility: 1 }];
  const lmB = [{ x: 0.3, y: 0.4, z: 0, visibility: 1 }];
  const result = {
    landmarks: [lmA, lmB],
    worldLandmarks: [],
    handedness: [[cat('Left')], [cat('Right')]],
    handednesses: [[cat('Left')], [cat('Right')]],
  };
  const hands = toHandInputs(result);
  expect(hands).toHaveLength(2);
  expect(hands[0]).toEqual({ landmarks: lmA, handedness: 'Left' });
  expect(hands[1].handedness).toBe('Right');
});

test('no hands gives an empty list', () => {
  expect(toHandInputs({ landmarks: [], worldLandmarks: [], handedness: [], handednesses: [] })).toEqual([]);
});
