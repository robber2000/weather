class TrainGame {
    constructor() {
        this.placedTrains = [];
        this.currentStep = 0;
        this.isGameRunning = false;
        this.gameStarted = false;
        
        this.initElements();
        this.bindEvents();
    }

    initElements() {
        this.trainIcon = document.getElementById('trainIcon');
        this.placementTrack = document.getElementById('placementTrack');
        this.runningTrack = document.getElementById('runningTrack');
        this.runningTrain = document.getElementById('runningTrain');
        this.distanceModal = document.getElementById('distanceModal');
        this.distanceInput = document.getElementById('distanceInput');
        
        this.detectBtn = document.getElementById('detectBtn');
        this.startBtn = document.getElementById('startBtn');
        this.resetBtn = document.getElementById('resetBtn');
        this.confirmBtn = document.getElementById('confirmBtn');
        this.cancelBtn = document.getElementById('cancelBtn');
    }

    bindEvents() {
        // 拖拽事件
        this.trainIcon.addEventListener('dragstart', this.handleDragStart.bind(this));
        this.placementTrack.addEventListener('dragover', this.handleDragOver.bind(this));
        this.placementTrack.addEventListener('drop', this.handleDrop.bind(this));
        this.placementTrack.addEventListener('dragenter', this.handleDragEnter.bind(this));
        this.placementTrack.addEventListener('dragleave', this.handleDragLeave.bind(this));

        // 按钮事件
        this.detectBtn.addEventListener('click', this.detectTrains.bind(this));
        this.startBtn.addEventListener('click', this.startGame.bind(this));
        this.resetBtn.addEventListener('click', this.resetGame.bind(this));
        this.confirmBtn.addEventListener('click', this.confirmDistance.bind(this));
        this.cancelBtn.addEventListener('click', this.cancelDistance.bind(this));

        // 弹窗事件
        this.distanceModal.addEventListener('click', (e) => {
            if (e.target === this.distanceModal) {
                this.cancelDistance();
            }
        });

        // 键盘事件
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.distanceModal.style.display === 'block') {
                this.cancelDistance();
            }
            if (e.key === 'Enter' && this.distanceModal.style.display === 'block') {
                this.confirmDistance();
            }
        });
    }

    handleDragStart(e) {
        if (this.isGameRunning) {
            e.preventDefault();
            return;
        }
        e.dataTransfer.setData('text/plain', 'train');
    }

    handleDragOver(e) {
        e.preventDefault();
    }

    handleDragEnter(e) {
        e.preventDefault();
        if (!this.isGameRunning) {
            this.placementTrack.classList.add('drag-over');
        }
    }

    handleDragLeave(e) {
        if (!this.placementTrack.contains(e.relatedTarget)) {
            this.placementTrack.classList.remove('drag-over');
        }
    }

    handleDrop(e) {
        e.preventDefault();
        this.placementTrack.classList.remove('drag-over');
        
        if (this.isGameRunning) {
            return;
        }

        const data = e.dataTransfer.getData('text/plain');
        if (data === 'train') {
            this.currentDropEvent = e;
            this.showDistanceModal();
        }
    }

    showDistanceModal() {
        this.distanceModal.style.display = 'block';
        this.distanceInput.value = '';
        this.distanceInput.focus();
    }

    confirmDistance() {
        const distance = parseInt(this.distanceInput.value);
        if (!distance || distance < 1 || distance > 100) {
            alert('请输入1-100之间的有效距离！');
            return;
        }

        this.placeTrain(this.currentDropEvent, distance);
        this.distanceModal.style.display = 'none';
    }

    cancelDistance() {
        this.distanceModal.style.display = 'none';
        this.currentDropEvent = null;
    }

    placeTrain(e, distance) {
        const rect = this.placementTrack.getBoundingClientRect();
        const trackLine = this.placementTrack.querySelector('.track-line');
        const trackRect = trackLine.getBoundingClientRect();
        
        const x = e.clientX - trackRect.left;
        const percentage = Math.max(0, Math.min(100, (x / trackRect.width) * 100));
        
        const trainElement = document.createElement('div');
        trainElement.className = 'placed-train';
        trainElement.innerHTML = `
            🚂
            <div class="step-indicator">步骤 ${this.placedTrains.length + 1}</div>
        `;
        trainElement.style.left = percentage + '%';
        
        const trainData = {
            element: trainElement,
            position: percentage,
            distance: distance,
            id: Date.now(),
            stepNumber: this.placedTrains.length + 1
        };
        
        this.placedTrains.push(trainData);
        this.placementTrack.appendChild(trainElement);
        
        // 添加点击事件以显示详细信息
        trainElement.addEventListener('click', () => {
            if (!this.isGameRunning) {
                alert(`火车 ${trainData.stepNumber}\n位置: ${percentage.toFixed(1)}%\n行驶距离: ${distance}`);
            }
        });
    }

    detectTrains() {
        if (this.placedTrains.length === 0) {
            alert('轨道上没有火车！');
            return;
        }

        let message = `检测到 ${this.placedTrains.length} 辆火车：\n\n`;
        this.placedTrains.forEach((train, index) => {
            message += `火车 ${index + 1}:\n`;
            message += `  位置: ${train.position.toFixed(1)}%\n`;
            message += `  行驶距离: ${train.distance}\n\n`;
        });

        alert(message);
    }

    async startGame() {
        if (this.placedTrains.length === 0) {
            alert('请先在放置轨道上放置火车！');
            return;
        }

        if (this.isGameRunning) {
            alert('游戏正在进行中！');
            return;
        }

        this.isGameRunning = true;
        this.gameStarted = true;
        this.currentStep = 0;
        
        // 禁用按钮
        this.startBtn.disabled = true;
        this.detectBtn.disabled = true;
        
        // 显示行驶火车
        this.runningTrain.style.display = 'block';
        this.runningTrain.style.left = '-50px';
        
        // 按位置排序火车
        const sortedTrains = [...this.placedTrains].sort((a, b) => a.position - b.position);
        
        let currentPosition = 0;
        
        for (let i = 0; i < sortedTrains.length; i++) {
            const train = sortedTrains[i];
            const targetPosition = train.position;
            
            // 高亮当前步骤的火车
            this.highlightCurrentStep(train);
            
            // 移动到目标位置
            await this.moveTrainTo(targetPosition);
            
            // 停留一段时间
            await this.delay(1000);
            
            // 继续行驶指定距离
            const trackWidth = this.runningTrack.querySelector('.track-line').offsetWidth;
            const distanceInPixels = (train.distance / 100) * trackWidth;
            const newPosition = targetPosition + (distanceInPixels / trackWidth) * 100;
            
            await this.moveTrainTo(Math.min(100, newPosition));
            await this.delay(500);
            
            currentPosition = newPosition;
            this.currentStep++;
        }
        
        // 游戏结束
        this.runningTrain.style.display = 'none';
        this.isGameRunning = false;
        this.startBtn.disabled = false;
        this.detectBtn.disabled = false;
        
        // 清除高亮
        this.clearAllHighlights();
        
        alert('游戏完成！');
    }

    highlightCurrentStep(train) {
        // 清除之前的高亮
        this.clearAllHighlights();
        
        // 高亮当前火车
        train.element.classList.add('current-step');
    }

    clearAllHighlights() {
        this.placedTrains.forEach(train => {
            train.element.classList.remove('current-step');
        });
    }

    async moveTrainTo(targetPercentage) {
        return new Promise(resolve => {
            const trackWidth = this.runningTrack.querySelector('.track-line').offsetWidth;
            const targetPixels = (targetPercentage / 100) * trackWidth;
            
            this.runningTrain.style.left = targetPixels + 'px';
            
            // 等待CSS过渡完成
            setTimeout(resolve, 2000);
        });
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    resetGame() {
        if (this.isGameRunning) {
            if (!confirm('游戏正在进行中，确定要重新开始吗？')) {
                return;
            }
        }

        // 清除所有放置的火车
        this.placedTrains.forEach(train => {
            train.element.remove();
        });
        this.placedTrains = [];
        
        // 重置游戏状态
        this.isGameRunning = false;
        this.gameStarted = false;
        this.currentStep = 0;
        
        // 隐藏行驶火车
        this.runningTrain.style.display = 'none';
        this.runningTrain.style.left = '-50px';
        
        // 启用按钮
        this.startBtn.disabled = false;
        this.detectBtn.disabled = false;
        
        // 关闭弹窗
        this.distanceModal.style.display = 'none';
        
        alert('游戏已重置！');
    }
}

// 初始化游戏
document.addEventListener('DOMContentLoaded', () => {
    new TrainGame();
});

// 防止页面刷新时的拖拽默认行为
document.addEventListener('dragover', (e) => {
    e.preventDefault();
});

document.addEventListener('drop', (e) => {
    e.preventDefault();
});