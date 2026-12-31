import "@fontsource/alegreya/500-italic.css";
import "@fontsource/alegreya/700.css";
import "@fontsource/alegreya/800.css";
import "@fontsource/alegreya-sans/500.css";
import "@fontsource/alegreya-sans/700.css";
import "@fontsource/alegreya-sans/800.css";
import "./ui/styles/tokens.css";
import "./ui/styles/design.css";
import "./ui/styles/settings.css";
import "./ui/styles/app.css";
import "./ui/styles/saves.css";
import "./ui/styles/war.css";
import "./ui/styles/wall.css";
import "./ui/styles/siege.css";
import "./ui/styles/research.css";
import { startApp } from "./ui/app";

const root = document.querySelector<HTMLElement>("#app");
if (root) startApp(root);
