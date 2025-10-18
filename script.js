class TrainGame {
    constructor() {
        this.placedTrains = [];
        this.runningTrains = [];
        this.currentStep = 0;
        this.isGameRunning = false;
        this.trainIdCounter = 0;
        
        this.initializeElements();
        this.bindEvents();
    }

    initializeElements() {
        this.trainIcon = document.getElementById('trainIcon');
        this.placementTrack = document.getElementById('placementTrack');
        this.runningTrack = document.getElementById('runningTrack');
        this.distanceModal = document.getElementById('distanceModal');
        this.distanceInput = document.getElementById('distanceInput');
        this.stepText = document.getElementById('stepText');
        
        this.detectBtn = document.getElementById('detectTrain');
        this.startBtn = document.getElementById('startGame');
        this.restartBtn = document.getElementById('restartGame');
        this.confirmBtn = document.getElementById('confirmDistance');
        this.cancelBtn = document.getElementById('cancelDistance');
    }

    bindEvents() {
        // 拖拽事件
        this.trainIcon.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/plain', 'train');
        });

        this.placementTrack.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.placementTrack.style.backgroundColor = '#e3f2fd';
        });

        this.placementTrack.addEventListener('dragleave', (e) => {
            this.placementTrack.style.backgroundColor = '#f8f9fa';
        });

        this.placementTrack.addEventListener('drop', (e) => {
            e.preventDefault();
            this.placementTrack.style.backgroundColor = '#f8f9fa';
            this.showDistanceModal();
        });

        // 按钮事件
        this.detectBtn.addEventListener('click', () => this.detectTrains());
        this.startBtn.addEventListener('click', () => this.startGame());
        this.restartBtn.addEventListener('click', () => this.restartGame());
        this.confirmBtn.addEventListener('click', () => this.confirmDistance());
        this.cancelBtn.addEventListener('click', () => this.hideDistanceModal());

        // 弹窗事件
        this.distanceInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.confirmDistance();
            }
        });

        // 点击弹窗外部关闭
        this.distanceModal.addEventListener('click', (e) => {
            if (e.target === this.distanceModal) {
                this.hideDistanceModal();
            }
        });
    }

    showDistanceModal() {
        this.distanceModal.style.display = 'block';
        this.distanceInput.value = '';
        this.distanceInput.focus();
    }

    hideDistanceModal() {
        this.distanceModal.style.display = 'none';
    }

    confirmDistance() {
        const distance = parseInt(this.distanceInput.value);
        if (distance && distance > 0 && distance <= 100) {
            this.addTrainToPlacementTrack(distance);
            this.hideDistanceModal();
        } else {
            alert('请输入1-100之间的有效距离！');
        }
    }

    addTrainToPlacementTrack(distance) {
        const trainId = ++this.trainIdCounter;
        const trainElement = document.createElement('div');
        trainElement.className = 'placed-train';
        trainElement.innerHTML = '🚂';
        trainElement.dataset.trainId = trainId;
        trainElement.dataset.distance = distance;
        trainElement.title = `行驶距离: ${distance}`;
        
        // 随机位置放置
        const trackRect = this.placementTrack.getBoundingClientRect();
        const trainWidth = 40;
        const randomX = Math.random() * (trackRect.width - trainWidth - 40) + 20;
        const randomY = trackRect.height / 2 - 20;
        
        trainElement.style.left = randomX + 'px';
        trainElement.style.top = randomY + 'px';
        
        this.placementTrack.appendChild(trainElement);
        this.placedTrains.push({
            id: trainId,
            element: trainElement,
            distance: distance,
            x: randomX,
            y: randomY
        });

        // 添加点击删除功能
        trainElement.addEventListener('click', () => {
            this.removeTrainFromPlacement(trainId);
        });
    }

    removeTrainFromPlacement(trainId) {
        const trainIndex = this.placedTrains.findIndex(train => train.id === trainId);
        if (trainIndex !== -1) {
            this.placedTrains[trainIndex].element.remove();
            this.placedTrains.splice(trainIndex, 1);
        }
    }

    detectTrains() {
        const count = this.placedTrains.length;
        alert(`检测到 ${count} 辆火车在放置轨道上`);
    }

    startGame() {
        if (this.placedTrains.length === 0) {
            alert('请先在放置轨道上放置火车！');
            return;
        }

        if (this.isGameRunning) {
            alert('游戏正在进行中！');
            return;
        }

        this.isGameRunning = true;
        this.currentStep = 0;
        this.runningTrains = [];
        this.startBtn.disabled = true;
        this.startBtn.textContent = '游戏进行中...';

        // 清空行驶轨道
        const existingTrains = this.runningTrack.querySelectorAll('.running-train');
        existingTrains.forEach(train => train.remove());

        // 开始运行火车
        this.runNextTrain();
    }

    runNextTrain() {
        if (this.currentStep >= this.placedTrains.length) {
            this.endGame();
            return;
        }

        const currentTrain = this.placedTrains[this.currentStep];
        this.createRunningTrain(currentTrain);
        this.updateStepIndicator();
        this.highlightCurrentTrain(currentTrain.id);
    }

    createRunningTrain(trainData) {
        const trainElement = document.createElement('div');
        trainElement.className = 'running-train';
        trainElement.innerHTML = '🚂';
        trainElement.dataset.trainId = trainData.id;
        trainElement.style.left = '0px';
        trainElement.style.top = '50%';
        trainElement.style.transform = 'translateY(-50%)';

        this.runningTrack.appendChild(trainElement);
        this.runningTrains.push({
            id: trainData.id,
            element: trainElement,
            distance: trainData.distance
        });

        // 动画移动到目标位置
        const trackWidth = this.runningTrack.offsetWidth;
        const targetPosition = (trainData.distance / 100) * (trackWidth - 40);
        
        setTimeout(() => {
            trainElement.style.left = targetPosition + 'px';
            
            // 到达目标位置后，显示步骤提示
            setTimeout(() => {
                this.showStepPrompt(trainData.id);
                this.currentStep++;
                
                // 继续下一辆火车
                setTimeout(() => {
                    this.runNextTrain();
                }, 2000);
            }, 2000);
        }, 100);
    }

    highlightCurrentTrain(trainId) {
        // 高亮当前步骤的火车
        const trainElement = document.querySelector(`[data-train-id="${trainId}"]`);
        if (trainElement) {
            trainElement.style.boxShadow = '0 0 20px #ff6b6b';
            trainElement.style.transform = 'scale(1.1)';
        }
    }

    showStepPrompt(trainId) {
        const trainElement = document.querySelector(`[data-train-id="${trainId}"]`);
        if (trainElement) {
            const prompt = document.createElement('div');
            prompt.className = 'step-prompt';
            prompt.textContent = `步骤 ${this.currentStep + 1}`;
            prompt.style.cssText = `
                position: absolute;
                top: -30px;
                left: 50%;
                transform: translateX(-50%);
                background: #ff6b6b;
                color: white;
                padding: 5px 10px;
                border-radius: 15px;
                font-size: 12px;
                font-weight: bold;
                z-index: 20;
                animation: pulse 1s infinite;
            `;
            
            trainElement.style.position = 'relative';
            trainElement.appendChild(prompt);
            
            // 3秒后移除提示
            setTimeout(() => {
                if (prompt.parentNode) {
                    prompt.remove();
                }
            }, 3000);
        }
    }

    updateStepIndicator() {
        this.stepText.textContent = `步骤: ${this.currentStep + 1}/${this.placedTrains.length}`;
    }

    endGame() {
        this.isGameRunning = false;
        this.startBtn.disabled = false;
        this.startBtn.textContent = '开始游戏';
        alert('所有火车已到达目的地！游戏结束！');
    }

    restartGame() {
        // 清空所有火车
        this.placedTrains.forEach(train => train.element.remove());
        this.runningTrains.forEach(train => train.element.remove());
        
        this.placedTrains = [];
        this.runningTrains = [];
        this.currentStep = 0;
        this.isGameRunning = false;
        this.trainIdCounter = 0;
        
        this.startBtn.disabled = false;
        this.startBtn.textContent = '开始游戏';
        this.stepText.textContent = '步骤: 0';
        
        // 重置轨道样式
        this.placementTrack.style.backgroundColor = '#f8f9fa';
    }
}

// 添加脉冲动画
const style = document.createElement('style');
style.textContent = `
    @keyframes pulse {
        0% { transform: translateX(-50%) scale(1); }
        50% { transform: translateX(-50%) scale(1.1); }
        100% { transform: translateX(-50%) scale(1); }
    }
`;
document.head.appendChild(style);

// 初始化游戏
document.addEventListener('DOMContentLoaded', () => {
    new TrainGame();
});