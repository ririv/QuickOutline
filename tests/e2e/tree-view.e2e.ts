import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    await page.goto('/test/tree/index.html');
});

test('递归渲染层级并受控展开', async ({ page }) => {
    await expect(page.getByRole('tree', { name: '测试树' })).toBeVisible();
    await expect(page.getByTestId('row-alpha-child')).toBeVisible();
    await expect(page.getByTestId('depth-alpha-child')).toHaveText('2');

    await page.getByTestId('toggle-alpha').click();
    await expect(page.getByTestId('row-alpha-child')).toBeHidden();

    await page.getByTestId('toggle-alpha').click();
    await expect(page.getByTestId('row-alpha-child')).toBeVisible();
});

test('单选状态由使用方控制', async ({ page }) => {
    await page.getByTestId('row-bravo').click();

    await expect(page.getByTestId('selected')).toHaveText('bravo');
    await expect(page.locator('[data-tree-item-id="bravo"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-tree-item-id="alpha"]')).toHaveAttribute('aria-selected', 'false');
});

test('通过真实 DOM 拖放事件重新排列节点', async ({ page }) => {
    const source = page.getByTestId('drag-alpha');
    const target = page.getByTestId('row-bravo');

    await source.dragTo(target);

    await expect(page.getByTestId('root-order')).toHaveText('bravo,alpha,charlie');
    await expect(page.locator('[role="tree"] > [role="treeitem"]')).toHaveCount(3);
});
