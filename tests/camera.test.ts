import { expect, test } from 'vitest';
import { cameraErrorMessage } from '../src/camera/camera';

test('permission denied explains permission', () => {
  expect(cameraErrorMessage({ name: 'NotAllowedError' })).toMatch(/permission/i);
});

test('missing camera says no camera', () => {
  expect(cameraErrorMessage({ name: 'NotFoundError' })).toMatch(/No camera/);
});

test('anything else gives a generic message', () => {
  expect(cameraErrorMessage(new Error('boom'))).toMatch(/Couldn't start the camera/);
  expect(cameraErrorMessage(undefined)).toMatch(/Couldn't start the camera/);
});
