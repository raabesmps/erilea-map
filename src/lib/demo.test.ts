import { describe, expect, it } from 'vitest'
import { ADARLAN_PADRAO, adarlanNoModo, DEMO, resolverAdarlan, resolverTerrasen, TERRASEN_PADRAO } from './demo'

describe('Adarlan na demonstração', () => {
  it('fora da demo fica desligado; só o parâmetro experimental liga', () => {
    expect(ADARLAN_PADRAO).toBeNull()
    expect(resolverAdarlan(undefined)).toBeNull()
    expect(resolverAdarlan('lixo')).toBeNull()
    expect(resolverAdarlan('D3r')).toBeNull()
    expect(resolverAdarlan('A2d3r')).toBe('A2d3r')
  })
  it('na demo vale a D3r sem parâmetro, e ?adarlan=off desliga', () => {
    expect(resolverAdarlan(undefined, 'D3r')).toBe('D3r')
    expect(resolverAdarlan('off', 'D3r')).toBeNull()
    expect(resolverAdarlan('A1', 'D3r')).toBe('A1')
  })
  it('a D3r usa a textura aprovada de cada modo; os outros valores passam como estão', () => {
    expect(adarlanNoModo('D3r', 'colorido')).toBe('A2d3r')
    expect(adarlanNoModo('D3r', 'classico')).toBe('A3d3r')
    expect(adarlanNoModo('B1', 'classico')).toBe('B1')
    expect(adarlanNoModo(null, 'colorido')).toBeNull()
  })
})

describe('modo de demonstração', () => {
  it('fora da demo (testes e dev), Terrasen fica desligada por padrão: o mapa é o da v1.0.0', () => {
    expect(DEMO).toBe(false)
    expect(TERRASEN_PADRAO).toBeNull()
    expect(resolverTerrasen(undefined)).toBeNull()
    expect(resolverTerrasen('lixo')).toBeNull()
  })
  it('os parâmetros de comparação continuam valendo', () => {
    for (const v of ['A', 'B', 'C', 'AB'] as const) expect(resolverTerrasen(v)).toBe(v)
  })
  it('na demo, sem parâmetro vale A em cor e B no sépia; ?terrasen=off volta ao mapa original', () => {
    expect(resolverTerrasen(undefined, 'AB')).toBe('AB')
    expect(resolverTerrasen('lixo', 'AB')).toBe('AB')
    expect(resolverTerrasen('off', 'AB')).toBeNull()
    expect(resolverTerrasen('C', 'AB')).toBe('C')
  })
})
