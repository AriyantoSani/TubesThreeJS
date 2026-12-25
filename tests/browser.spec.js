const { test, expect } = require('playwright/test');

async function waitForBlenderModels(page) {
    await page.waitForFunction(() => {
        const container = document.querySelector('#game-container');
        return container.dataset.ghostModel === 'loaded' && container.dataset.pacmanModel === 'loaded';
    }, null, { timeout: 15000 });
}

function collectRuntimeErrors(page) {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    return errors;
}

test('desktop: renders, starts, moves, pauses, and restarts without runtime errors', async ({ page }, testInfo) => {
    const errors = collectRuntimeErrors(page);
    const textureRequests = [];
    page.on('requestfinished', (request) => {
        if (request.url().includes('/textures/')) textureRequests.push(request.url().split('/').pop());
    });
    await page.goto('http://127.0.0.1:8000');
    await page.waitForSelector('#game-container canvas');
    await expect(page.locator('.author-names')).toContainText('Nicolavickh Yohanes');
    await page.click('#start-button');
    await waitForBlenderModels(page);
    await expect(page.locator('#game-container')).toHaveAttribute('data-pacman-renderer', 'custom');
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(800);

    await expect(page.locator('#start-screen')).toBeHidden();
    await expect(page.locator('.minimap-panel')).toBeVisible();
    await expect(page.locator('#minimap')).toBeVisible();
    await expect(page.locator('#score')).not.toHaveText('000000');
    await page.keyboard.press('p');
    await expect(page.locator('#pause-screen')).toBeVisible();
    await page.keyboard.press('p');
    await expect(page.locator('#pause-screen')).toBeHidden();

    await page.click('#help-button');
    await expect(page.locator('#help-screen')).toBeVisible();
    await page.click('#help-done-button');
    await expect(page.locator('#help-screen')).toBeHidden();

    await page.keyboard.press('r');
    await expect(page.locator('#score')).toHaveText('000000');
    await page.keyboard.press('c');
    await expect(page.locator('#camera-button')).toHaveText('▣');
    await page.screenshot({ path: testInfo.outputPath('pacman-overview.png') });
    await page.keyboard.press('c');
    await expect(page.locator('#camera-button')).toHaveText('⌖');
    await page.screenshot({ path: testInfo.outputPath('pacman-gameplay.png') });
    expect(textureRequests).toEqual(expect.arrayContaining(['bg.jpg', 'wall.jpg', 'dot.jpeg', 'cherry.jpg']));
    expect(errors).toEqual([]);
});

test('mobile: touch controls and responsive layout are usable', async ({ page }, testInfo) => {
    const errors = collectRuntimeErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:8000');
    await page.waitForSelector('#game-container canvas');
    await page.click('#start-button');
    await waitForBlenderModels(page);
    await page.click('[data-direction="left"]');
    await page.waitForTimeout(800);

    await expect(page.locator('#mobile-controls')).toBeVisible();
    await expect(page.locator('#start-screen')).toBeHidden();
    await expect(page.locator('.minimap-panel')).toBeVisible();
    await expect(page.locator('#minimap')).toBeVisible();
    await expect(page.locator('#score')).not.toHaveText('000000');
    await page.screenshot({ path: testInfo.outputPath('pacman-mobile.png') });
    expect(errors).toEqual([]);
});
