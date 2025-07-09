import { logout, getCurrentUser } from '../utils/api.js';

function calculateAge(dateOfBirth) {
    if (!dateOfBirth) {
        console.debug("[Header] No dateOfBirth provided for age calculation");
        return null;
    }
    try {
        console.debug("[Header] Calculating age for dateOfBirth:", dateOfBirth);
        const birthDate = new Date(dateOfBirth);

        // Check if the date is valid
        if (isNaN(birthDate.getTime())) {
            console.warn("[Header] Invalid date format for dateOfBirth:", dateOfBirth);
            return null;
        }

        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        console.debug("[Header] Calculated age:", age);
        return age;
    } catch (e) {
        console.error("[Header] Error calculating age:", e.message || e);
        return null;
    }
}

export function renderHeader(user, onLogout) {
    const name = user ? ((user.FirstName || user.first_name || '') + ' ' + (user.LastName || user.last_name || '')).trim() || user.Username || user.username || 'User' : 'User';
    const avatar = user && (user.Avatar || user.avatar) ? (user.Avatar || user.avatar) : '/static/assets/favicon.svg'; // fallback to default avatar
    return `
        <header class="header">
            <div class="logo-container">
                <img src="/static/assets/logo.png" alt="Logo" class="logo">
                <span class="app-title">Social</span>
            </div>
            <div class="user-info">
                <img src="${avatar}" alt="User Avatar" class="user-avatar" style="width:32px;height:32px;border-radius:50%;object-fit:cover;margin-right:8px;vertical-align:middle;">
                <span class="user-name">${name}</span>
                <button id="header-logout-btn" class="btn btn-secondary">Logout</button>
            </div>
        </header>
    `;
}

export function initHeaderEvents(onLogout) {
    const logoutBtn = document.getElementById('header-logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            if (onLogout) onLogout();
        });
    }
}

/**
 * Notification preferences management
 */
const NotificationPreferences = {
    get: () => {
        const prefs = localStorage.getItem('chatNotificationPreferences');
        return prefs ? JSON.parse(prefs) : {
            sound: true,
            desktop: true,
            visual: true,
            volume: 0.3
        };
    },

    set: (preferences) => {
        localStorage.setItem('chatNotificationPreferences', JSON.stringify(preferences));
        console.debug("[Header] Notification preferences updated:", preferences);
    }
};

export function attachHeaderEvents() {
    // ... (rest of the code unchanged)
} 