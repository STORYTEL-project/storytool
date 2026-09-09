const AUTH_STORAGE_KEY = "isAuthenticated";

export const isAuthenticated = () =>
  localStorage.getItem(AUTH_STORAGE_KEY) === "true";

export const setAuthenticated = (value) => {
  if (value) {
    localStorage.setItem(AUTH_STORAGE_KEY, "true");
  } else {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  }

  window.dispatchEvent(new Event("authchange"));
};
