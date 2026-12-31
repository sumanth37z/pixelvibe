import { ToastProvider } from "./components/Toasts";
import { AppShell } from "./components/layout/AppShell";
import { useRoute } from "./lib/router";
import Dashboard from "./pages/Dashboard";
import Gallery from "./pages/Gallery";
import ImageDetails from "./pages/ImageDetails";
import Processing from "./pages/Processing";
import Settings from "./pages/Settings";
import Upload from "./pages/Upload";
import { AppProvider } from "./store/AppStore";

function Router() {
  const route = useRoute();
  let page;
  switch (route.name) {
    case "upload":
      page = <Upload />;
      break;
    case "gallery":
      page = <Gallery />;
      break;
    case "processing":
      page = <Processing />;
      break;
    case "image":
      page = <ImageDetails id={route.id} />;
      break;
    case "settings":
      page = <Settings />;
      break;
    default:
      page = <Dashboard />;
  }
  return <AppShell route={route}>{page}</AppShell>;
}

export default function App() {
  return (
    <ToastProvider>
      <AppProvider>
        <Router />
      </AppProvider>
    </ToastProvider>
  );
}
