/**
 * INCURSION 2227 — browser entry point.
 * Boots the application shell: orbital menu backdrop, FIRST CONTACT mission,
 * development character viewer and Canvas 2D compatibility fallback.
 */
import { App } from './core/App.js';

const app = new App(document);
app.init();
