export function renderHome() {
    const app = document.getElementById('main-content') || document.getElementById('app');
    if (app) {
        app.innerHTML = `<h1>Welcome Home!</h1><p>This is the home page.</p>`;
    }
} 