import { describe, expect, it } from 'vitest'
import { convertLength, formatLength, parseLength } from './lengths.js'

describe('element sizes', () => {
  it('reads pixels from numbers and other units from strings', () => {
    expect(parseLength(390)).toEqual({ number: 390, unit: 'px' })
    expect(parseLength('12.5rem')).toEqual({ number: 12.5, unit: 'rem' })
    expect(parseLength('50svh')).toEqual({ number: 50, unit: 'svh' })
    for (const value of [null, undefined, '', 'red', '5lightyears']) expect(parseLength(value)).toEqual({ number: 0, unit: 'px' })
  })

  it('stores sizes within their bounds, and nothing without a unit', () => {
    expect(formatLength(390.4, 'px', { min: 0, max: 2400 })).toBe(390)
    expect(formatLength(130, '%', { min: 0, max: 100 })).toBe('100%')
    expect(formatLength(1.256, 'rem', { min: 0, max: 150 })).toBe('1.26rem')
    expect(formatLength(0, 'vw', { min: 0, max: 100 })).toBe(0)
    expect(formatLength(0, 'vh', { min: 1, max: 100 })).toBe('1vh')
  })

  it('keeps about the same size when the unit changes', () => {
    expect(convertLength(48, 'rem', { min: 0.75, max: 15 })).toBe('3rem')
    expect(convertLength('3rem', 'px', { min: 12, max: 240 })).toBe(48)
    expect(convertLength('40vh', 'svh', { min: 1, max: 100 })).toBe('40svh')
    expect(convertLength(2400, '%', { min: 0, max: 100 })).toBe('100%')
    expect(convertLength('50%', '%', { min: 0, max: 100 })).toBe('50%')
    expect(convertLength(0, '%', { min: 0, max: 100 })).toBe(0)
  })
})
