import { describe, it, expect } from 'vitest';
import { ReturnStack } from '../src/content/return-stack';

describe('ReturnStack', () => {
  it('pushes and pops entries in LIFO order', () => {
    const stack = new ReturnStack();
    expect(stack.push(100)).toBe(true);
    expect(stack.push(600)).toBe(true);
    expect(stack.size).toBe(2);
    expect(stack.pop()?.scrollY).toBe(600);
    expect(stack.pop()?.scrollY).toBe(100);
    expect(stack.pop()).toBeNull();
  });

  it('ignores duplicates within duplicateThresholdPx', () => {
    const stack = new ReturnStack(20, 80);
    expect(stack.push(500)).toBe(true);
    expect(stack.push(540)).toBe(false);
    expect(stack.push(460)).toBe(false);
    expect(stack.push(585)).toBe(true);
    expect(stack.size).toBe(2);
  });

  it('drops oldest entry when maxDepth is exceeded', () => {
    const stack = new ReturnStack(3, 10);
    stack.push(100);
    stack.push(200);
    stack.push(300);
    stack.push(400);
    expect(stack.size).toBe(3);
    expect(stack.pop()?.scrollY).toBe(400);
    expect(stack.pop()?.scrollY).toBe(300);
    expect(stack.pop()?.scrollY).toBe(200);
    expect(stack.pop()).toBeNull();
  });
});
