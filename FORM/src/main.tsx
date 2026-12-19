import {Component, StrictMode, type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import App from './App'
import './index.css'
class Failure extends Component<{children:ReactNode},{error:boolean}> {
 state={error:false}
 static getDerivedStateFromError(){return {error:true}}
 render(){return this.state.error?<main className="app-shell stack"><h1>Не удалось открыть FORM</h1><p>Проверь, что браузеру доступно локальное хранилище. Данные не удалялись.</p><button onClick={()=>location.reload()}>Попробовать ещё раз</button></main>:this.props.children}
}
createRoot(document.getElementById('root')!).render(<StrictMode><Failure><App/></Failure></StrictMode>)
