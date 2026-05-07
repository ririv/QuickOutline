<script lang="ts">
    import { onMount } from 'svelte';
    import type { MeasureScheduler } from '@/lib/incremental-engine/measure-scheduler.svelte';
    import type { Block } from '@/lib/incremental-engine/model.ts';

    let { scheduler, width }: { scheduler: MeasureScheduler; width: number } = $props();

    let container: HTMLElement | undefined = $state();
    let currentBlock = $derived(scheduler.currentBlock);
    let currentMeasurementToken = $derived(scheduler.currentMeasurementToken);

    $effect(() => {
        if (currentBlock && container) {
            // 当有新块需要测量时，DOM 会更新。
            // 我们需要确保 ResizeObserver 能捕捉到它。
            // 实际上，只要 content 变了，RO 就会触发。
        }
    });

    onMount(() => {
        const ro = new ResizeObserver((entries) => {
            const block = currentBlock;
            if (!block) return;
            
            for (const entry of entries) {
                const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
                if (height > 0) {
                    // 测量完成，通知调度器
                    // 使用 setTimeout 避免 "ResizeObserver loop limit exceeded"
                    // 并给 Svelte 一点时间清理
                    const id = block.id;
                    const token = currentMeasurementToken;
                    setTimeout(() => {
                        scheduler.resolve(id, token, height);
                    }, 0);
                }
            }
        });

        if (container) ro.observe(container);

        return () => ro.disconnect();
    });
</script>

<div 
    bind:this={container}
    class="measurer-container"
    aria-hidden="true"
    style="width: {width}px;"
>
    {#if currentBlock}
        <div class="virtual-block measure-target">
            <!-- 直接复用 block 内容渲染逻辑，确保样式一致 -->
            <div class="block-content">
                {#if currentBlock.type === 'img'}
                     {@html currentBlock.content}
                {:else}
                     {@html currentBlock.content}
                {/if}
            </div>
        </div>
    {/if}
</div>

<style>
    .measurer-container {
        position: absolute;
        top: 0;
        left: 0;
        visibility: hidden; /* 关键：不可见但保留布局 */
        pointer-events: none;
        width: 100%;
        z-index: -1;
    }

    .measure-target {
        position: relative !important; /* 不使用绝对定位，让它自然撑开容器 */
        width: 100%;
        height: auto;
    }
</style>
