import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import { i18n } from './i18n'
import { router } from './router'

const app = createApp(App).use(createPinia()).use(i18n).use(router)

// Mounting paints the map synchronously: wait for one frame so the loading notice of index.html is on screen first.
requestAnimationFrame(() => setTimeout(() => app.mount('#app'), 0))
