import { createRouter } from "@solidjs/router";
import Approvals from "./pages/approvals";
import Chat from "./pages/chat";
import { Audit, Bots, Grants } from "./pages/tables";

const UI_BASE = "/naisei";

const Router = createRouter({
  base: UI_BASE,
  routes: [
    { path: "/", component: Chat },
    { path: "/chat", component: Chat },
    { path: "/approvals", component: Approvals },
    { path: "/bots", component: Bots },
    { path: "/grants", component: Grants },
    { path: "/audit", component: Audit },
  ],
});

export default function App() {
  return (
    <Router>
      {(props) => (
        <>
          <nav class="flex gap-4 border-b p-3 text-sm">
            <a href={`${UI_BASE}/chat`}>チャット</a>
            <a href={`${UI_BASE}/approvals`}>承認</a>
            <a href={`${UI_BASE}/bots`}>Bot</a>
            <a href={`${UI_BASE}/grants`}>grants</a>
            <a href={`${UI_BASE}/audit`}>監査ログ</a>
          </nav>
          {props.children}
        </>
      )}
    </Router>
  );
}
