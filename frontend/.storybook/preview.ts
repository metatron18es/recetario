import { setup, type Preview } from '@storybook/vue3-vite'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import '../src/assets/main.css'

// Router en memoria con ruta comodín: los RouterLink se resuelven sin navegar fuera del iframe.
const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/:pathMatch(.*)*', component: { render: () => null } }],
})

setup((app) => {
  app.use(createPinia())
  app.use(router)
})

const preview: Preview = {
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    // Viewports alineados con los breakpoints del diseño (640 / 1024).
    viewport: {
      options: {
        mobile: { name: 'Mobile (375)', styles: { width: '375px', height: '812px' }, type: 'mobile' },
        tablet: { name: 'Tablet (768)', styles: { width: '768px', height: '1024px' }, type: 'tablet' },
        desktop: { name: 'Escritorio (1280)', styles: { width: '1280px', height: '800px' }, type: 'desktop' },
      },
    },
    docs: { codePanel: true, source: { type: 'dynamic' } },
    options: { storySort: { order: ['Foundations', 'Atoms', 'Molecules', 'Organisms', 'Templates', 'Pages'] } },
  },
}

export default preview
