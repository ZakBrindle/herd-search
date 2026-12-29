export const PRIMARY_DEV_EMAIL = 'z4kbrindle@gmail.com';

export function isPrimaryDevUser(email?: string | null, emailVerified?: boolean): boolean {
    return Boolean(
        email &&
        email.toLowerCase() === PRIMARY_DEV_EMAIL &&
        emailVerified !== false
    );
}
