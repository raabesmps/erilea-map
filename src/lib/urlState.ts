import { watch } from 'vue'
import type { Router } from 'vue-router'
import { useAppStore } from '../stores/app'
import { i18n } from '../i18n'
import { GEO_PADRAO } from './geografia'
import { configAdarlan } from './biomas/adarlan/adarlan-bioma'
import { resolverTerrasen, TERRASEN_PADRAO } from './demo'

/** Two-way sync between the URL query (?livro=&lang=&lugar=) and the store. */
export function useUrlState(router: Router) {
  const store = useAppStore()
  const q = router.currentRoute.value.query

  const lang = q.lang === 'en' || q.lang === 'pt' ? q.lang : (i18n.global.locale.value as 'pt' | 'en')
  store.setLang(lang)
  store.setBook(q.livro ?? 1)
  let savedStyle: string | null = null
  try {
    savedStyle = localStorage.getItem('erilea-style')
  } catch {
    /* storage unavailable */
  }
  store.setStyle((q.estilo ?? savedStyle) === 'classico' ? 'classico' : 'colorido')
  if (typeof q.lugar === 'string') store.openPlace(q.lugar)
  store.geo = q.geo === '1' ? 'v1' : q.geo === '2' ? 'v2' : GEO_PADRAO
  store.hidro = q.hidro === 'media' ? 'media' : q.hidro === 'nenhuma' ? 'nenhuma' : 'alta'
  store.terrasen = resolverTerrasen(q.terrasen)
  // prototype P1 of Adarlan (ground only); invalid values activate nothing
  store.adarlan = typeof q.adarlan === 'string' && configAdarlan(q.adarlan) ? q.adarlan : null
  store.vetor = q.vetor !== '0'
  // approved finish: B (papel=1) is the default; ?papel=0 (A) and ?papel=2 (C) stay available for comparison
  store.papel = q.papel === '0' ? 0 : q.papel === '2' ? 2 : 1

  watch(
    () => store.lang,
    (l) => {
      i18n.global.locale.value = l
      document.documentElement.lang = l === 'pt' ? 'pt-BR' : 'en'
    },
    { immediate: true },
  )

  watch(
    () => [store.book, store.lang, store.placeId, store.style] as const,
    ([book, lang, lugar, estilo]) => {
      const query: Record<string, string> = { livro: String(book), lang }
      if (lugar) query.lugar = lugar
      if (estilo === 'classico') query.estilo = estilo
      if (store.geo !== GEO_PADRAO) query.geo = store.geo.slice(1)
      if (store.hidro !== 'alta') query.hidro = store.hidro
      // the URL only carries Terrasen when it differs from the build default (the demo needs no parameter)
      if (store.terrasen !== TERRASEN_PADRAO) query.terrasen = store.terrasen ?? 'off'
      if (store.adarlan) query.adarlan = store.adarlan
      // vector options belong to every refined biome (Terrasen, Adarlan), not to Terrasen alone
      const algumBioma = !!(store.terrasen || store.adarlan)
      if (algumBioma && !store.vetor) query.vetor = '0'
      if (algumBioma && store.vetor && store.papel !== 1) query.papel = String(store.papel)
      router.replace({ query })
    },
    { immediate: true },
  )
}
