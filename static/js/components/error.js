// Placeholder for error component
export function handleApiError(error, options) { return { shouldShowInline: true }; }
export function renderError(code, message) { document.body.innerHTML = `<h1>${code}</h1><p>${message}</p>`; }
export function renderErrorFromURL() { renderError('404', 'Page Not Found'); } 