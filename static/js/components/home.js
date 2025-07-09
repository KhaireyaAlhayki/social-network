import { logout, getCurrentUser } from '../utils/api.js';
import { renderHeader, initHeaderEvents } from './header.js';
import { renderSidebar } from './sidebar.js';
import { renderChatSidebar } from './chat.js';

export function renderHome() {
    const app = document.getElementById('main-content') || document.getElementById('app');
    const user = getCurrentUser();
    let name = 'User';
    if (user) {
        if ((user.FirstName || user.first_name) && (user.LastName || user.last_name)) {
            name = `${user.FirstName || user.first_name} ${user.LastName || user.last_name}`;
        } else if (user.Username || user.username) {
            name = user.Username || user.username;
        }
    }
    if (app) {
        app.innerHTML = `
            ${renderHeader(user, async () => {
                await logout();
                window.location.href = '/';
            })}
            <div class="page-layout">
                ${renderSidebar()}
                <main class="main-feed">
                    <h1>Welcome Home, ${name}!</h1>
                    <p>This is the home page.</p>
                </main>
                ${renderChatSidebar()}
            </div>
        `;
        // Initialize logout event for header
        initHeaderEvents(async () => {
            await logout();
            window.location.href = '/';
        });
    }
} 