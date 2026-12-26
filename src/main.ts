import './ui/style.css'
import {Game} from './app'

try {
  new Game()
} catch(error) {
  console.error(error)
  const app=document.querySelector<HTMLElement>('#app')!
  app.innerHTML='<section class="boot"><strong>无法启动三维场景</strong><p>请使用支持 WebGL 2 的浏览器并启用硬件加速，然后重新打开游戏。</p><p id="diagnostic"></p></section>'
  document.querySelector('#diagnostic')!.textContent=String(error)
}
