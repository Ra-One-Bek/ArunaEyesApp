import { Route, Routes } from "react-router-dom"
import HeroSection from "./pages/HeroPage"
import NavigatePage from "./pages/NavigatePage"
import AiAssistantPage from "./pages/AiAssistantPage"
import StatusGlasses from "./pages/StatusGlasses"

function App() {

  return (
    <>
      <Routes>
        <Route path="/" element={<HeroSection />} />
        <Route path="/nav" element={<NavigatePage />} />
        <Route path="/assistant" element={<AiAssistantPage />} />
        <Route path="/status" element={<StatusGlasses />} />

      </Routes>
    </>
  )
}

export default App
