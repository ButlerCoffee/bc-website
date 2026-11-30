import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLang } from '../context/LangContext'
import { useProducts, getProduct } from '../data/productsApi'
import './PromoBanner.css'

/**
 * Holiday announcement strip above the nav.
 * Shows until END (exclusive), unless the visitor closes it or the product
 * is hidden or sold out in the admin. To run a new promo: change PROMO.
 */
const PROMO = {
  id: 'navidad-2026',                       // new id = shows again for people who closed the last one
  slug: 'pack-navidad-3x250g',
  end: '2027-01-07',                        // after Reyes
  text: {
    en: 'Holiday gifting: Pack Navidad, three coffees gift-wrapped, free shipping.',
    es: 'Regalos de Navidad: Pack Navidad, tres cafés envueltos para regalo, envío gratis.',
  },
  short: {                                  // phones
    en: 'Pack Navidad: 3 coffees, gift-wrapped, free shipping.',
    es: 'Pack Navidad: 3 cafés, envuelto para regalo, envío gratis.',
  },
  cta: { en: 'Shop the pack', es: 'Ver el pack' },
}

const KEY = `bc_promo_closed_${PROMO.id}`

export default function PromoBanner() {
  const { lang } = useLang()
  const { products, loading } = useProducts()
  const ref = useRef(null)
  const [closed, setClosed] = useState(() => {
    try { return localStorage.getItem(KEY) === '1' } catch { return false }
  })

  const product = getProduct(products, PROMO.slug)
  const live = new Date() < new Date(PROMO.end)
  const show = live && !closed && !(!loading && (!product || product.visible === false || product.soldOut))

  // Pages offset their content by --nav-h; grow it while the strip is visible.
  useEffect(() => {
    document.documentElement.classList.toggle('has-promo', show)
    return () => document.documentElement.classList.remove('has-promo')
  }, [show])

  // Not sticky: as the page scrolls, slide the whole nav up by the strip's
  // height so the strip scrolls away and the bar ends up at the top.
  useEffect(() => {
    if (!show) return
    const root = document.documentElement
    const onScroll = () => {
      const h = ref.current ? ref.current.offsetHeight : 0
      root.style.setProperty('--promo-shift', `${Math.min(Math.max(window.scrollY, 0), h)}px`)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      root.style.removeProperty('--promo-shift')
    }
  }, [show])

  if (!show) return null

  const close = () => {
    setClosed(true)
    try { localStorage.setItem(KEY, '1') } catch {}
  }

  return (
    <div ref={ref} className="promo" role="region" aria-label={lang === 'es' ? 'Promoción' : 'Promotion'}>
      <Link to={`/store/product/${PROMO.slug}`} className="promo__link">
        <span className="promo__text promo__text--long">{PROMO.text[lang] || PROMO.text.en}</span>
        <span className="promo__text promo__text--short">{PROMO.short[lang] || PROMO.short.en}</span>
        <span className="promo__cta">{PROMO.cta[lang] || PROMO.cta.en} →</span>
      </Link>
      <button className="promo__close" onClick={close} aria-label={lang === 'es' ? 'Cerrar' : 'Close'}>×</button>
    </div>
  )
}
