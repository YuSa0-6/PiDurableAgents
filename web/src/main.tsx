import { render } from "@solidjs/web";
import App from "./app";
import "./solid-ui.css";

const root = document.getElementById("root");
if (root) render(() => <App />, root);
