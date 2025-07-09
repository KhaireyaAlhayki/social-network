// Placeholder for API utility functions
export async function login(identifier, password) { return { success: true }; }
export async function signup(formData) {
    let body, headers;
    if (formData.avatar) {
        // Use FormData for file upload
        body = new FormData();
        body.append('firstName', formData.firstName);
        body.append('lastName', formData.lastName);
        body.append('username', formData.username);
        body.append('email', formData.email);
        body.append('gender', formData.gender);
        body.append('dateOfBirth', formData.dateOfBirth);
        body.append('password', formData.password);
        body.append('nickname', formData.nickname);
        body.append('aboutMe', formData.aboutMe);
        body.append('avatar', formData.avatar);
        headers = undefined; // Let browser set multipart boundary
    } else {
        // Send as JSON
        body = JSON.stringify({
            firstName: formData.firstName,
            lastName: formData.lastName,
            username: formData.username,
            email: formData.email,
            gender: formData.gender,
            dateOfBirth: formData.dateOfBirth,
            password: formData.password,
            nickname: formData.nickname,
            aboutMe: formData.aboutMe,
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
            const error = await response.text();
            return { success: false, error };
        }
        const data = await response.json();
        return { success: true, data };
    } catch (err) {
        return { success: false, error: err.message };
    }
} 