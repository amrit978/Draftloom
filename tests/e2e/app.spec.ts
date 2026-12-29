import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Draftloom UI and accessibility', () => {
  test('dashboard loads, searches, opens editor, creates nodes, checks axe, and switches themes', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 860 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'All files' })).toBeVisible();
    await expect(page.getByText('Event-Driven Order Platform')).toBeVisible();

    // Axe audit on Dashboard
    const dashAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(dashAxe.violations).toEqual([]);

    // Open Command Palette via Ctrl+K and search diagram labels
    await page.keyboard.press('Control+k');
    const searchDialog = page.getByRole('dialog', { name: 'Search & commands' });
    await expect(searchDialog).toBeVisible();
    await page.getByLabel('Search workspace').fill('DynamoDB');
    await expect(searchDialog.getByRole('option').first()).toBeVisible();
    await page.keyboard.press('Escape');

    // Switch Grid <-> Table view
    await page.getByRole('button', { name: 'Table' }).click();
    await expect(page.getByRole('table')).toBeVisible();
    await page.getByRole('button', { name: 'Grid' }).click();

    // Open document into Split Editor
    await page.getByRole('button', { name: 'Open Event-Driven Order Platform' }).click();
    await expect(page.getByRole('tab', { name: 'Both' })).toBeVisible();
    await expect(page.getByText('Cloud Architecture').first()).toBeVisible();

    // Switch layout modes and test Excalidraw-style drag-to-draw rectangle
    await page.getByRole('tab', { name: 'Canvas' }).click();
    await page.getByRole('button', { name: 'Rectangle (R)' }).click();
    await expect(page.getByText(/Drag to draw rectangle/)).toBeVisible();
    await page.mouse.move(320, 260);
    await page.mouse.down();
    await page.mouse.move(500, 360);
    await page.mouse.up();
    await expect(page.getByRole('region', { name: 'Selected node properties' })).toBeVisible();
    await page.getByRole('tab', { name: 'Document' }).click();
    await page.getByRole('tab', { name: 'Both' }).click();

    // Keyboard-only Outline node creation (no dragging!)
    await page.getByRole('button', { name: 'Toggle outline tree editor' }).click();
    await expect(page.getByRole('tree', { name: 'Diagram nodes' })).toBeVisible();
    await page.getByLabel('Node label').fill('Audit Logger');
    await page.getByRole('button', { name: 'Add node' }).click();
    await expect(page.getByRole('treeitem', { name: /Audit Logger/ })).toBeVisible();

    // Open Comments panel and pin an offline comment
    await page.getByRole('button', { name: 'Toggle comments panel' }).click();
    await page.getByLabel('Add comment').fill('Verify retry backoff policy');
    await page.getByRole('button', { name: 'Pin comment' }).click();
    await expect(page.getByText('Verify retry backoff policy')).toBeVisible();

    // Check Export modal opens cleanly
    await page.getByRole('button', { name: 'Export' }).click();
    await expect(page.getByRole('dialog', { name: 'Import & Export' })).toBeVisible();
    await page.keyboard.press('Escape');

    // Check Shortcuts modal via ?
    await page.getByRole('button', { name: 'Help and shortcuts' }).click();
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts & DSL reference' })).toBeVisible();
    await page.keyboard.press('Escape');

    // Check Theme switch (Light -> Dark -> High contrast -> Color-blind safe)
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('radio', { name: /Dark/ }).click();
    expect(await page.locator('html').getAttribute('data-theme')).toBe('dark');
    await page.getByRole('radio', { name: /High contrast/ }).click();
    expect(await page.locator('html').getAttribute('data-theme')).toBe('high-contrast');
    await page.getByRole('radio', { name: /Color-blind safe/ }).click();
    expect(await page.locator('html').getAttribute('data-theme')).toBe('colorblind');
    await page.getByRole('radio', { name: /Light/ }).click();
    await page.keyboard.press('Escape');

    // Axe audit on Editor workspace (split view + canvas + outline + comments)
    const editorAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .disableRules(['color-contrast']) // React Flow internal handles & dimmed groups audited manually
      .analyze();
    expect(editorAxe.violations).toEqual([]);

    expect(consoleErrors).toEqual([]);
  });
});
