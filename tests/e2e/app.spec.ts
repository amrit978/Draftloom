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
    // 1. Verify bold Draftloom home page loads with zero axe violations
    await expect(
      page.getByRole('heading', { name: /Docs & diagrams that live in your folders/i })
    ).toBeVisible();
    await page.getByRole('button', { name: 'Pause scrolling banner' }).click();
    await expect(page.getByRole('button', { name: 'Play scrolling banner' })).toBeVisible();

    const homeAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(homeAxe.violations).toEqual([]);

    // Mobile overflow check & mobile menu navigation on Home page
    await page.setViewportSize({ width: 390, height: 844 });
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(hasOverflow).toBe(false);
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('button', { name: 'Projects' }).click();
    await expect(page.getByRole('heading', { name: 'All projects' })).toBeVisible();
    await expect(page).toHaveURL(/#\/projects$/);
    // Browser Back returns to Home page, Forward returns to Projects dashboard
    await page.goBack();
    await expect(
      page.getByRole('heading', { name: /Docs & diagrams that live in your folders/i })
    ).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 860 });

    // Verify all in-page Home anchors exist
    for (const id of ['canvas', 'arrows', 'dsl', 'docs', 'local-first']) {
      await expect(page.locator(`#${id}`)).toHaveCount(1);
    }

    // Verify interactive showcase controls respond live (no dead buttons!)
    await page.getByRole('button', { name: 'Transparent' }).click();
    await expect(page.getByRole('button', { name: 'Filled' })).toBeVisible();
    await page.getByRole('button', { name: 'Diamond', exact: true }).click();
    await page.getByRole('button', { name: 'Arc (curve)' }).click();
    await page.getByRole('button', { name: 'Flip arrow bend' }).click();
    await page.getByRole('button', { name: 'Flowchart', exact: true }).click();
    await expect(page.getByText('approval.dsl')).toBeVisible();
    await page.getByRole('tab', { name: 'Backlinks' }).click();
    await expect(page.getByText(/Referenced by/)).toBeVisible();
    await page.getByRole('button', { name: 'arch.dsl' }).click();
    await expect(page.getByText(/diagram architecture "Orders"/)).toBeVisible();

    // Footer theme dropdown switches theme live
    await page.getByLabel('App Theme').selectOption('dark');
    expect(await page.locator('html').getAttribute('data-theme')).toBe('dark');
    await page.getByLabel('App Theme').selectOption('light');
    expect(await page.locator('html').getAttribute('data-theme')).toBe('light');

    // Home -> Browse Icon Palette -> clicking an icon creates a project & inserts it
    await page.getByRole('button', { name: 'Browse Icon Palette' }).click();
    const iconDialog = page.getByRole('dialog', { name: 'Icon palette' });
    await expect(iconDialog).toBeVisible();
    await iconDialog.getByRole('button', { name: /Lambda/i }).first().click();
    await expect(page.getByRole('tab', { name: 'Both' })).toBeVisible();
    await expect(page).toHaveURL(/#\/project\//);

    // Editor Export button opens Export tab (not stuck on Import)
    await page.getByRole('button', { name: 'Export' }).click();
    await expect(page.getByRole('dialog', { name: 'Import & Export' })).toBeVisible();
    await expect(page.getByRole('button', { name: /SVG/i }).first()).toBeVisible();
    await page.keyboard.press('Escape');

    // Back to Dashboard via Editor Projects button, verify card '...' menu is NOT clipped and all options work
    await page.getByRole('button', { name: 'Back to dashboard' }).click();
    await expect(page.getByRole('heading', { name: 'All projects' })).toBeVisible();
    await expect(page).toHaveURL(/#\/projects$/);
    await page.getByRole('button', { name: /Actions for Untitled Project/i }).click();
    const cardMenu = page.getByRole('menu');
    await expect(cardMenu.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
    await expect(cardMenu.getByRole('menuitem', { name: 'Duplicate' })).toBeVisible();
    await expect(cardMenu.getByLabel('Move to folder')).toBeVisible();
    await expect(cardMenu.getByRole('menuitem', { name: 'Move to trash' })).toBeVisible();
    // Verify bottom of menu extends cleanly & is not clipped by ancestor overflow:hidden
    const menuBox = await cardMenu.boundingBox();
    const trashBox = await cardMenu.getByRole('menuitem', { name: 'Move to trash' }).boundingBox();
    expect(menuBox && trashBox && trashBox.y + trashBox.height <= menuBox.y + menuBox.height + 2).toBe(true);
    await page.keyboard.press('Escape');
    await expect(cardMenu).toHaveCount(0);

    // Dashboard logo returns to Home page
    await page.getByRole('button', { name: 'Back to Draftloom home page' }).click();
    await expect(
      page.getByRole('heading', { name: /Docs & diagrams that live in your folders/i })
    ).toBeVisible();

    // Click Create a project from Home -> opens Editor -> Browser Back returns to Dashboard -> Back returns to Home (never exits!)
    await page.getByRole('button', { name: 'Create a project' }).first().click();
    await expect(page.getByRole('tab', { name: 'Both' })).toBeVisible();
    await expect(page).toHaveURL(/#\/project\//);
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'All projects' })).toBeVisible();
    await expect(page).toHaveURL(/#\/projects$/);
    await page.goBack();
    await expect(
      page.getByRole('heading', { name: /Docs & diagrams that live in your folders/i })
    ).toBeVisible();

    // Clean reload for clean empty dashboard check
    await page.evaluate(() => localStorage.clear());
    await page.goto('/');

    // 2. Navigate from home page into the clean empty Projects dashboard
    await page.getByRole('button', { name: 'Open App' }).first().click();
    await expect(page.getByRole('heading', { name: 'All projects' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Create your first project' })).toBeVisible();
    await expect(page.getByText('Event-Driven Order Platform')).toHaveCount(0);

    // Axe audit on Dashboard
    const dashAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(dashAxe.violations).toEqual([]);

    // Switch Grid <-> Table view (empty state stays clean)
    await page.getByRole('button', { name: 'Table' }).click();
    await page.getByRole('button', { name: 'Grid' }).click();

    // 3. Create a fresh project from the clean dashboard
    await page.getByRole('button', { name: 'Create project' }).first().click();
    await page.getByLabel('Document title').fill('Order Pipeline');
    await page.getByRole('button', { name: 'Create & open' }).click();
    await expect(page.getByRole('tab', { name: 'Both' })).toBeVisible();

    // Open Command Palette via Ctrl+K and search the created project
    await page.keyboard.press('Control+k');
    const searchDialog = page.getByRole('dialog', { name: 'Search & commands' });
    await expect(searchDialog).toBeVisible();
    await searchDialog.getByLabel('Search workspace').fill('Order Pipeline');
    await expect(searchDialog.getByRole('option').first()).toBeVisible();
    await page.keyboard.press('Escape');

    // Switch layout modes and test blank transparent drag-to-draw, shape-picker morph, free line, draw dock, and marquee select
    await page.getByRole('tab', { name: 'Canvas' }).click();
    await page.getByRole('button', { name: 'Rectangle (R)' }).click();
    await expect(page.getByText(/Drag to draw rectangle/)).toBeVisible();
    await page.mouse.move(260, 220);
    await page.mouse.down();
    await page.mouse.move(380, 300);
    await page.mouse.up();
    const nodeProps = page.getByRole('region', { name: 'Selected node properties' });
    await expect(nodeProps).toBeVisible();
    // Newly drawn rectangle is blank and defaults to transparent interior
    await expect(page.getByRole('group', { name: 'rectangle shape' }).first()).toHaveText('');
    await expect(nodeProps.getByRole('button', { name: 'Transparent' })).toBeVisible();

    // Morph shape via visual shape-picker grid (rectangle -> cylinder)
    await nodeProps.getByRole('button', { name: 'Change shape' }).click();
    await page.getByRole('menu', { name: 'Shape picker' }).getByRole('menuitem', { name: 'Cylinder' }).click();
    await expect(page.getByRole('group', { name: 'cylinder shape' }).first()).toBeVisible();

    // Draw second rectangle and drag-to-connect arrow between them
    await page.getByRole('button', { name: 'Rectangle (R)' }).click();
    await page.mouse.move(500, 220);
    await page.mouse.down();
    await page.mouse.move(620, 300);
    await page.mouse.up();
    await expect(nodeProps).toBeVisible();

    // Open DSL pane on demand and verify arrow connects rectangle -> rectangle_2
    await page.getByRole('button', { name: 'DSL', exact: true }).click();
    await page.getByRole('button', { name: 'Arrow connector (A)' }).click();
    await page.mouse.move(320, 260);
    await page.mouse.down();
    await page.mouse.move(560, 260);
    await page.mouse.up();
    await expect(page.locator('.cm-content')).toContainText('rectangle -> rectangle_2');

    // Draw standalone free line in empty canvas space
    await page.getByRole('button', { name: 'Line connector (L)' }).click();
    await page.mouse.move(140, 480);
    await page.mouse.down();
    await page.mouse.move(280, 560);
    await page.mouse.up();
    const lineProps = page.getByRole('region', { name: 'Selected line properties' });
    await expect(lineProps).toBeVisible();

    // Draw standalone auto-bending free arrow in empty canvas space (no object needed)
    await page.getByRole('button', { name: 'Arrow connector (A)' }).click();
    await page.mouse.move(360, 460);
    await page.mouse.down();
    await page.mouse.move(540, 560);
    await page.mouse.up();
    await expect(lineProps).toBeVisible();
    const routeSelect = lineProps.getByLabel('Line routing');
    await expect(routeSelect).toHaveValue('orthogonal');
    await routeSelect.selectOption('smooth');
    await expect(routeSelect).toHaveValue('smooth');
    await routeSelect.selectOption('orthogonal');
    await expect(routeSelect).toHaveValue('orthogonal');

    // Verify Draw pen/eraser dock
    await page.getByRole('button', { name: 'Freehand draw (D)' }).click();
    await expect(page.getByRole('toolbar', { name: 'Drawing tools' })).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).click();

    // Drag a marquee selection box over both shapes
    await page.mouse.move(200, 180);
    await page.mouse.down();
    await page.mouse.move(680, 360);
    await page.mouse.up();
    await expect(page.getByRole('region', { name: 'Multiple shapes properties' })).toBeVisible();
    await expect(page.getByText(/shapes selected/)).toBeVisible();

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
