import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import {VitePWA} from 'vite-plugin-pwa'
export default defineConfig({base:'./',plugins:[react(),tailwindcss(),VitePWA({registerType:'prompt',includeAssets:['icon.svg','apple-touch-icon.png'],manifest:{id:'./',name:'FORM — личный трекер',short_name:'FORM',description:'Питание, тренировки и прогресс. Ваши данные остаются на устройстве.',lang:'ru',start_url:'./',scope:'./',display:'standalone',background_color:'#101110',theme_color:'#101110',icons:[{src:'icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:'icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},{src:'icon-maskable.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]},workbox:{navigateFallback:'index.html',globPatterns:['**/*.{js,css,html,png,svg,woff2,webmanifest}'],cleanupOutdatedCaches:true}})]})
