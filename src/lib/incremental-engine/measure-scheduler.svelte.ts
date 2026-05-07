import { type Block } from './model.ts';

export class MeasureScheduler {
    // 待测量队列 (LIFO or FIFO? FIFO usually)
    private queue: Block[] = [];
    private processing = false;
    private nextToken = 0;
    
    // 当前正在测量的任务
    // 使用 $state 暴露给 Svelte 组件进行渲染
    public currentBlock = $state<Block | null>(null);
    public currentMeasurementToken = $state(0);

    // 回调函数：当测量完成时调用
    private onMeasure: (id: string, height: number) => void;

    constructor(onMeasure: (id: string, height: number) => void) {
        this.onMeasure = onMeasure;
    }

    public enqueue(block: Block) {
        // 简单去重
        const queuedIndex = this.queue.findIndex(b => b.id === block.id);
        if (queuedIndex >= 0) {
            this.queue[queuedIndex] = block;
            return;
        }
        if (this.currentBlock?.id === block.id) {
            this.queue.unshift(block);
            this.currentBlock = null;
            this.currentMeasurementToken = ++this.nextToken;
            this.processing = false;
            this.schedule();
            return;
        }
        
        this.queue.push(block);
        this.schedule();
    }

    private schedule() {
        if (this.processing) return;
        if (this.queue.length === 0) return;

        this.processing = true;
        
        // 使用 requestIdleCallback 在空闲时测量
        // 如果浏览器不支持，回退到 setTimeout 并模拟 deadline
        const run = window.requestIdleCallback || ((cb: IdleRequestCallback) => {
            const start = Date.now();
            return setTimeout(() => {
                cb({
                    didTimeout: false,
                    timeRemaining: () => Math.max(0, 50 - (Date.now() - start))
                });
            }, 1);
        });

        run((deadline) => {
            this.processQueue(deadline);
        });
    }

    private processQueue(deadline: IdleDeadline | { timeRemaining: () => number }) {
        // 只要还有时间且队列不为空
        while (this.queue.length > 0 && deadline.timeRemaining() > 5) {
            const block = this.queue.shift();
            if (!block) break;

            this.measureOne(block);
            
            // 注意：因为 DOM 渲染是异步的（Svelte tick），我们不能在一个 loop 里连续测多个
            // 除非我们在 measureOne 里等待 DOM 更新。
            // 实际上，为了简单起见，我们一次只调度一个，等待 ResizeObserver 回调后再调度下一个。
            // 所以这里的 while 循环其实只执行一次，然后通过回调触发下一次 schedule。
            break; 
        }

        // 如果时间不够了，或者 break 了，这里不用做额外处理
        // 下一次 schedule 会在 resolve 时触发
    }

    private measureOne(block: Block) {
        // 设置当前块，触发 Measurer 组件渲染
        this.currentBlock = block;
        this.currentMeasurementToken = ++this.nextToken;
        
        // 这里的逻辑是：
        // 1. 设置 currentBlock
        // 2. Svelte 响应，更新 DOM
        // 3. Measurer 组件里的 ResizeObserver 触发
        // 4. Measurer 调用 this.resolve()
    }

    // 由 Measurer 组件调用
    public resolve(id: string, token: number, height: number) {
        if (this.currentBlock?.id !== id || this.currentMeasurementToken !== token) return;

        // 报告高度
        this.onMeasure(id, height);
        
        // 清空当前块
        this.currentBlock = null;
        this.processing = false;

        // 继续调度下一个
        this.schedule();
    }
}
