// Motion enhances the content as it comes into view. No JS is required for visibility.
;(() => {
  const gsap = window.gsap
  if (!gsap || !('IntersectionObserver' in window)) return
  const root = document.documentElement
  const paused = () => root.hasAttribute('data-paused')
  const running = new Set()

  function lift(targets, distance = 15, duration = .47, stagger = .055) {
    const nodes = Array.from(targets).filter(node => node && node.getClientRects().length)
    if (paused() || !nodes.length) return
    const tween = gsap.fromTo(nodes,
      { y: distance, opacity: .32 },
      { y: 0, opacity: 1, duration, stagger, ease: 'power3.out',
        clearProps: 'opacity,transform', overwrite: 'auto',
        onComplete() { running.delete(this) },
        onInterrupt() { running.delete(this) }
      })
    running.add(tween)
  }
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue
      observer.unobserve(target)
      if (!target.contains(document.activeElement)) lift([target])
    }
  }, { rootMargin: '0px 0px 36px' })
  const sections = [
    '.tourTitle', '.rateIntro', '.calc', '.story > div:not([data-tilt])',
    '.deckHead', '.slide', '.lookup', '.listBlock article', '.faq > h2',
    '.contactForm', '.priceExample > div', '.closing .wrap'
  ]
  document.querySelectorAll(sections.join(',')).forEach(node => observer.observe(node))
  document.addEventListener('click', event => {
    if (paused()) return
    const button = event.target.closest('button')
    if (!button) return
    if (button.matches('[data-side],.flip,[data-amount]')) {
      const calc = button.closest('.calc')
      lift(calc.querySelectorAll(button.hasAttribute('data-amount') ? '#receive' : '.currency,#receive'), 4, .23, .02)
    } else if (button.matches('[data-mode]')) {
      lift(document.querySelectorAll('.lookupStatus'), 5, .27)
    } else if (button.matches('[data-way]')) {
      lift(document.querySelectorAll('[data-flow]:not([hidden]) .step'), 7, .29, .04)
    }
  })
  // Finish immediately when motion is paused, including a mid-transition change.
  new MutationObserver(() => {
    if (paused()) for (const tween of [...running]) tween.progress(1)
  }).observe(root, { attributes:true, attributeFilter:['data-paused'] })
})()
