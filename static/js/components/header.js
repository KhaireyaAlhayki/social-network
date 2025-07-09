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

export function renderHeader() {
    const user = getCurrentUser();
    const userLoggedIn = !!user;

    console.debug("[Header] Rendering header", {
        loggedIn: userLoggedIn,
        username: user?.username,
        email: user?.email,
        firstName: user?.firstName,
        lastName: user?.lastName,
        gender: user?.gender,
        dateOfBirth: user?.dateOfBirth,
        avatar: user?.avatar,
        fullUserData: user
    });

    // Validate critical user fields
    if (userLoggedIn) {
        console.debug("[Header] User data validation:", {
            hasUsername: !!user?.username,
            hasEmail: !!user?.email,
            hasFirstName: !!user?.firstName,
            hasLastName: !!user?.lastName,
            hasDateOfBirth: !!user?.dateOfBirth,
            hasGender: !!user?.gender,
            emailValue: user?.email,
            dateOfBirthValue: user?.dateOfBirth
        });
    }

    const defaultAvatar = '/static/assets/default-avatar.png';

    // Handle both simple string avatar and complex object avatar formats
    const avatarSrc = user?.avatar?.Valid ? user.avatar.String :
        (user?.avatar?.String ? user.avatar.String :
            (user?.avatar ? user.avatar : defaultAvatar));

    const headerHTML = `
        <a href="/home" class="logo-container">
            <img src="/static/assets/logo.png" alt="social">
            <span>Connect</span><span>social</span>
        </a>
        <div class="user-actions">
            ${userLoggedIn ? `
                <button id="new-post-btn" class="btn btn-primary"><i class="fa-regular fa-square-plus"></i> New post</button>
                <div class="user-dropdown-container">
                    <button id="avatar-dropdown-btn" class="avatar-btn">
                        <img src="${avatarSrc}" alt="User Avatar" onerror="this.onerror=null; this.src='${defaultAvatar}';">
                    </button>
                    <div id="user-dropdown-menu" class="dropdown-menu">
                        <!-- User Profile Section -->
                        <div class="dropdown-profile-section">
                            <div class="dropdown-avatar-container">
                                <img src="${avatarSrc}" alt="User Avatar" class="dropdown-avatar-large" onerror="this.onerror=null; this.src='${defaultAvatar}';">
                            </div>
                            <div class="dropdown-user-info">
                                <div class="user-fullname">${user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.username}</div>
                            </div>
                        </div>


                        <!-- User Details Section -->
                        <div class="dropdown-details-section">
                            <div class="dropdown-item user-detail">
                                <i class="fas fa-user"></i>
                                <span class="detail-label">Username:</span>
                                <span class="detail-value">${user.username}</span>
                            </div>
                            ${user.firstName ? `
                            <div class="dropdown-item user-detail">
                                <i class="fas fa-id-card"></i>
                                <span class="detail-label">Full Name:</span>
                                <span class="detail-value">${user.firstName} ${user.lastName || ''}</span>
                            </div>
                            ` : ''}
                            <div class="dropdown-item user-detail">
                                <i class="fas fa-envelope"></i>
                                <span class="detail-label">Email:</span>
                                <span class="detail-value">${user.email || 'Not provided'}</span>
                            </div>
                            ${user.gender ? `
                            <div class="dropdown-item user-detail">
                                <i class="fas fa-venus-mars"></i>
                                <span class="detail-label">Gender:</span>
                                <span class="detail-value">${user.gender.charAt(0).toUpperCase() + user.gender.slice(1)}</span>
                            </div>
                            ` : ''}
                            ${user.dateOfBirth ? `
                            <div class="dropdown-item user-detail">
                                <i class="fas fa-birthday-cake"></i>
                                <span class="detail-label">Age:</span>
                                <span class="detail-value">${calculateAge(user.dateOfBirth) || 'N/A'} years</span>
                            </div>
                            ` : ''}
                        </div>

                        <div class="dropdown-divider"></div>

                        <!-- Notification Settings Section -->
                        <div class="dropdown-notifications-section">
                            <div class="dropdown-section-header">
                                <i class="fas fa-bell"></i>
                                <span>Notification Settings</span>
                                <button id="dropdown-notifications-toggle" class="dropdown-toggle-btn" aria-label="Toggle notification settings">
                                    <i class="fas fa-chevron-down"></i>
                                </button>
                            </div>
                            <div id="dropdown-notifications-content" class="dropdown-notifications-content" style="display: none;">
                                <div class="notification-setting">
                                    <label class="notification-setting-label">
                                        <input type="checkbox" id="dropdown-notification-sound" class="notification-checkbox">
                                        <span class="notification-setting-text">
                                            <i class="fas fa-volume-up"></i>
                                            Sound notifications
                                        </span>
                                    </label>
                                </div>
                                <div class="notification-setting">
                                    <label class="notification-setting-label">
                                        <input type="checkbox" id="dropdown-notification-desktop" class="notification-checkbox">
                                        <span class="notification-setting-text">
                                            <i class="fas fa-desktop"></i>
                                            Desktop notifications
                                        </span>
                                    </label>
                                </div>
                                <div class="notification-setting">
                                    <label class="notification-setting-label">
                                        <input type="checkbox" id="dropdown-notification-visual" class="notification-checkbox">
                                        <span class="notification-setting-text">
                                            <i class="fas fa-eye"></i>
                                            Visual notifications
                                        </span>
                                    </label>
                                </div>
                                <div class="notification-setting volume-setting">
                                    <div class="volume-setting-header">
                                        <i class="fas fa-volume-down"></i>
                                        <span>Volume</span>
                                        <span id="dropdown-volume-display" class="volume-display">30%</span>
                                    </div>
                                    <input type="range" id="dropdown-notification-volume" class="volume-slider" min="0" max="100" value="30">
                                </div>

                                <!-- Advanced Notification Controls -->
                                <div class="notification-setting">
                                    <label class="notification-setting-label">
                                        <span class="notification-setting-text">
                                            <i class="fas fa-clock"></i>
                                            Do Not Disturb
                                        </span>
                                        <select id="dropdown-dnd-schedule" class="notification-select">
                                            <option value="off">Off</option>
                                            <option value="1h">1 Hour</option>
                                            <option value="4h">4 Hours</option>
                                            <option value="8h">8 Hours</option>
                                            <option value="custom">Custom</option>
                                        </select>
                                    </label>
                                </div>

                                <div class="notification-setting">
                                    <label class="notification-setting-label">
                                        <span class="notification-setting-text">
                                            <i class="fas fa-exclamation-triangle"></i>
                                            Priority Messages Only
                                        </span>
                                        <input type="checkbox" id="dropdown-priority-only" class="notification-checkbox">
                                    </label>
                                </div>

                                <div class="notification-setting">
                                    <label class="notification-setting-label">
                                        <span class="notification-setting-text">
                                            <i class="fas fa-music"></i>
                                            Notification Sound
                                        </span>
                                        <select id="dropdown-notification-sound-type" class="notification-select">
                                            <option value="default">Default</option>
                                            <option value="chime">Chime</option>
                                            <option value="bell">Bell</option>
                                            <option value="pop">Pop</option>
                                            <option value="custom">Custom</option>
                                        </select>
                                    </label>
                                </div>
                            </div>
                        </div>

                        <div class="dropdown-divider"></div>

                        <!-- Logout Section -->
                        <button id="dropdown-logout-btn" class="dropdown-item logout-item">
                            <i class="fas fa-sign-out-alt"></i>
                            <span>Logout</span>
                        </button>
                    </div>
                </div>
            ` : `
                <a href="/#/signup"><button class="btn btn-secondary"><i class="fas fa-user-plus"></i> Register</button></a>
                <a href="/"><button class="btn btn-primary"><i class="fas fa-sign-in-alt"></i> Login</button></a>
            `}
        </div>
    `;

    return headerHTML;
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