import { expect, test } from '@playwright/test';

test.describe('CLUBBIN Redesigned End-to-End', () => {
  test('Landing page, Featured Places, and responsive mobile nav work with zero console errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Your night\./i })).toBeVisible();
    await expect(page.getByText('Illustrative sample card')).toBeVisible();

    await page.goto('/venues');
    await expect(page.getByText(/Featured Places/i).first()).toBeVisible();
    await expect(page.getByText(/Koregaon Sound Room/i)).toBeVisible();

    // Mobile viewport check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('3-step onboarding, 4-item nav, swipe discovery, Create Plan, and Matches empty state work end-to-end', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const email = `e2e.redesign.${Date.now()}@test.clubbin.in`;

    await page.goto('/register');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Date of birth').fill('2000-04-12');
    await page.getByLabel('Password', { exact: true }).fill('Clubbin@123');
    await page.getByLabel('Confirm password').fill('Clubbin@123');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Create account' }).click();

    await page
      .waitForSelector('text=Continue to profile setup, h1:has-text("What\'s your name on Clubbin?")', {
        timeout: 15000,
      })
      .catch(() => {});

    const continueBtn = page.getByRole('button', { name: 'Continue to profile setup' });
    if (await continueBtn.isVisible()) {
      await continueBtn.click();
    }

    // 3-Step Onboarding (no photo upload, no budget fields)
    await expect(page).toHaveURL(/\/onboarding/);
    await page.getByLabel('Display nickname').fill('VibeCheck');
    await page.getByRole('button', { name: 'Continue' }).click(); // -> Step 2 (Personality)
    await page.getByRole('button', { name: "I'm making friends within 10 minutes." }).click();
    await page.getByRole('button', { name: 'Continue' }).click(); // -> Step 3 (Preferences)
    await page.getByRole('button', { name: 'Start swiping tonight' }).click();

    // Opens directly into Swipe Discovery (/discover), NOT a Home dashboard
    await expect(page).toHaveURL(/\/discover/, { timeout: 15000 });
    await expect(page.getByRole('button', { name: /People \(/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Open Crews \(/i })).toBeVisible();

    // Verify 4 primary desktop nav items exist
    const sidebar = page.getByRole('navigation', { name: 'Primary navigation' });
    await expect(sidebar.getByRole('link', { name: 'Create a Plan' })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'Messages' })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'Matches' })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'Featured Places' })).toBeVisible();

    // Matches empty state copy
    await sidebar.getByRole('link', { name: 'Matches' }).click();
    await expect(
      page.getByText('No connections yet. Your next night out could start with a swipe.')
    ).toBeVisible();

    // Create a Plan ("What's the plan tonight?")
    await sidebar.getByRole('link', { name: 'Create a Plan' }).click();
    await expect(page.getByRole('heading', { name: "What's the plan tonight?" })).toBeVisible();
    await page.getByLabel('Plan headline').fill('E2E Swipe Night in KP');
    await page.getByPlaceholder(/Share the vibe/i).fill('Heading out for late-night house & techno.');
    await page.getByRole('button', { name: 'Publish Partner Plan' }).click();
    await expect(page.getByText('E2E Swipe Night in KP')).toBeVisible();

    // Mobile 4-item bottom nav check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/discover');
    const mobileNav = page.getByRole('navigation', { name: 'Mobile navigation' });
    await expect(mobileNav.getByRole('link', { name: 'Create' })).toBeVisible();
    await expect(mobileNav.getByRole('link', { name: 'Messages' })).toBeVisible();
    await expect(mobileNav.getByRole('link', { name: 'Matches' })).toBeVisible();
    await expect(mobileNav.getByRole('link', { name: 'Places' })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Google OAuth button redirects to Google account selection cleanly', async ({ page }) => {
    await page.goto('/login');
    const googleBtn = page.getByRole('button', { name: /Continue with Google/i });
    await expect(googleBtn).toBeVisible();
    await googleBtn.click();

    await page.waitForURL(/accounts\.google\.com/, { timeout: 15000 });
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/redirect_uri_mismatch|invalid_client|deleted_client/i);
  });
});
