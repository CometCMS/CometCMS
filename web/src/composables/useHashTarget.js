import { nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'

const CONTROLS = 'input:not([type="hidden"]):not([disabled]), select, textarea, button'

/**
 * Scroll to the section or field a link names in its hash, and focus its first
 * control, as soon as the page is `ready` to show it. `reveal(id)` runs before
 * that, to open whatever hides the target.
 *
 * Watches the whole route rather than its hash, so following the same link
 * again (the command palette forces that) jumps back to the target.
 */
export function useHashTarget({ ready = () => true, reveal = () => {} } = {}) {
  const { currentRoute } = useRouter()

  watch(
    [currentRoute, () => !!ready()],
    async ([to, isReady]) => {
      const id = to.hash.slice(1)
      if (!id || !isReady) return
      // On arrival the page is still being mounted.
      await nextTick()
      reveal(id)
      await nextTick()
      const target = document.getElementById(id)
      if (!target) return
      const control = target.matches(CONTROLS) ? target : target.querySelector(CONTROLS)
      target.scrollIntoView({ behavior: 'smooth', block: target === control ? 'center' : 'start' })
      control?.focus({ preventScroll: true })
    },
    { immediate: true, flush: 'post' },
  )
}
