// Placeholder for API utility functions
export async function login(identifier, password) {
    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ usernameOrEmail: identifier, password })
        });
        if (!response.ok) {
            let error = 'Unknown error';
            let code = response.status;
            try {
                const data = await response.json();
                error = data.error || data.message || JSON.stringify(data);
            } catch (e) {
                // If JSON parsing fails, keep error as 'Unknown error'
            }
            return { success: false, error, code };
        }
        const data = await response.json();
        return { success: true, data };
    } catch (err) {
        return { success: false, error: err.message, code: 'NETWORK_ERROR' };
    }
}
export async function signup(formData) {
    let body, headers;
    if (formData.avatar) {
        // Use FormData for file upload
        body = new FormData();
        body.append('first_name', formData.first_name);
        body.append('last_name', formData.last_name);
        body.append('username', formData.username);
        body.append('email', formData.email);
        body.append('gender', formData.gender);
        body.append('date_of_birth', formData.date_of_birth);
        body.append('password', formData.password);
        body.append('nickname', formData.nickname);
        body.append('about_me', formData.about_me);
        body.append('avatar', formData.avatar);
        headers = undefined; // Let browser set multipart boundary
    } else {
        // Send as JSON
        body = JSON.stringify({
            first_name: formData.first_name,
            last_name: formData.last_name,
            username: formData.username,
            email: formData.email,
            gender: formData.gender,
            date_of_birth: formData.date_of_birth,
            password: formData.password,
            nickname: formData.nickname,
            about_me: formData.about_me,
            avatar: ''
        });
        headers = { 'Content-Type': 'application/json' };
    }
    try {
        const response = await fetch('/api/signup', {
            method: 'POST',
            body,
            headers
        });
        if (!response.ok) {
            let error = 'Unknown error';
            try {
                const data = await response.json();
                error = data.error || JSON.stringify(data);
            } catch (e) {
                // If JSON parsing fails, keep error as 'Unknown error'
            }
            return { success: false, error };
        }
        const data = await response.json();
        return { success: true, data };
    } catch (err) {
        return { success: false, error: err.message };
    }
}

export async function logout() {
    try {
        const response = await fetch('/api/logout', {
            method: 'POST',
            credentials: 'include'
        });
        // Clear any user data from localStorage/sessionStorage
        localStorage.removeItem('currentUser');
        sessionStorage.removeItem('currentUser');
        if (!response.ok) {
            let error = 'Unknown error';
            try {
                const data = await response.json();
                error = data.error || data.message || JSON.stringify(data);
            } catch (e) {}
            throw new Error(error);
        }
        return true;
    } catch (err) {
        // Still clear local/session storage
        localStorage.removeItem('currentUser');
        sessionStorage.removeItem('currentUser');
        throw err;
    }
}

export function getCurrentUser() {
    // Try to get from localStorage/sessionStorage first
    let user = null;
    try {
        user = JSON.parse(localStorage.getItem('currentUser'));
    } catch {}
    if (!user) {
        try {
            user = JSON.parse(sessionStorage.getItem('currentUser'));
        } catch {}
    }
    return user;
} 