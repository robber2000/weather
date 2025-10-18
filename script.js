class TrainGame {
    constructor() {
        this.placedTrains = [];
        this.currentStep = 0;
        this.gameRunning = false;
        this.movingTrainPosition = -30;
        
        this.initializeElements();
        this.bindEvents();
    }

    initializeElements() {
        // 按钮元素
        this.detectBtn = document.getElementById('detectTrain');
        this.startBtn = document.getElementById('startGame');
        this.restartBtn = document.getElementById('restartGame');
        
        // 火车和轨道元素
        this.trainIcon = document.getElementById('trainIcon');
        this.placementTrack = document.getElementById('placementTrack');
        this.placedTrainsContainer = document.getElementById('placedTrains');
        this.movingTrain = document.getElementById('movingTrain');
        
        // 弹窗元素
        this.modal = document.getElementById('distanceModal');
        this.distanceInput = document.getElementById('distanceInput');
        this.confirmBtn = document.getElementById('confirmDistance');
        this.cancelBtn = document.getElementById('cancelDistance');
        
        // 步骤指示器
        this.stepIndicator = document.getElementById('stepIndicator');
        this.currentStepSpan = document.getElementById('currentStep');
    }

    bindEvents() {
        // 按钮事件
        this.detectBtn.addEventListener('click', () => this.detectTrains());
        this.startBtn.addEventListener('click', () => this.startGame());
        this.restartBtn.addEventListener('click', () => this.restartGame());
        
        // 火车拖拽事件
        this.trainIcon.addEventListener('dragstart', (e) => this.handleDragStart(e));
        this.trainIcon.addEventListener('dragend', (e) => this.handleDragEnd(e));
        
        // 放置轨道拖拽事件
        this.placementTrack.addEventListener('dragover', (e) => this.handleDragOver(e));
        this.placementTrack.addEventListener('drop', (e) => this.handleDrop(e));
        this.placementTrack.addEventListener('dragenter', (e) => this.handleDragEnter(e));
        this.placementTrack.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        
        // 弹窗事件
        this.confirmBtn.addEventListener('click', () => this.confirmDistance());
        this.cancelBtn.addEventListener('click', () => this.cancelDistance());
        this.distanceInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.confirmDistance();
            }
        });
        
        // 点击弹窗外部关闭
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) {
                this.cancelDistance();
            }
        });
    }

    handleDragStart(e) {
        e.dataTransfer.setData('text/plain', 'train');
        this.trainIcon.classList.add('dragging');
    }

    handleDragEnd(e) {
        this.trainIcon.classList.remove('dragging');
    }

    handleDragOver(e) {
        e.preventDefault();
    }

    handleDragEnter(e) {
        e.preventDefault();
        this.placementTrack.classList.add('drop-zone');
    }

    handleDragLeave(e) {
        if (!this.placementTrack.contains(e.relatedTarget)) {
            this.placementTrack.classList.remove('drop-zone');
        }
    }

    handleDrop(e) {
        e.preventDefault();
        this.placementTrack.classList.remove('drop-zone');
        
        const data = e.dataTransfer.getData('text/plain');
        if (data === 'train') {
            this.showDistanceModal();
        }
    }

    showDistanceModal() {
        this.modal.style.display = 'block';
        this.distanceInput.focus();
        this.distanceInput.value = '';
    }

    confirmDistance() {
        const distance = parseInt(this.distanceInput.value);
        if (distance && distance > 0 && distance <= 100) {
            this.addTrainToTrack(distance);
            this.modal.style.display = 'none';
        } else {
            alert('请输入1-100之间的有效距离！');
        }
    }

    cancelDistance() {
        this.modal.style.display = 'none';
    }

    addTrainToTrack(distance) {
        const trainId = Date.now();
        const trainElement = document.createElement('div');
        trainElement.className = 'placed-train';
        trainElement.id = `train-${trainId}`;
        trainElement.innerHTML = `🚂<br><small>距离: ${distance}</small>`;
        
        // 存储火车数据
        this.placedTrains.push({
            id: trainId,
            element: trainElement,
            distance: distance,
            position: this.placedTrains.length
        });
        
        this.placedTrainsContainer.appendChild(trainElement);
        
        // 添加删除功能
        trainElement.addEventListener('click', () => this.removeTrain(trainId));
    }

    removeTrain(trainId) {
        const trainIndex = this.placedTrains.findIndex(train => train.id === trainId);
        if (trainIndex !== -1) {
            this.placedTrains.splice(trainIndex, 1);
            document.getElementById(`train-${trainId}`).remove();
            
            // 重新排列剩余火车的位置
            this.placedTrains.forEach((train, index) => {
                train.position = index;
            });
        }
    }

    detectTrains() {
        if (this.placedTrains.length === 0) {
            alert('没有检测到火车！请先拖拽火车到放置轨道。');
        } else {
            alert(`检测到 ${this.placedTrains.length} 辆火车！`);
        }
    }

    startGame() {
        if (this.placedTrains.length === 0) {
            alert('请先放置火车到轨道上！');
            return;
        }
        
        if (this.gameRunning) {
            alert('游戏正在进行中！');
            return;
        }
        
        this.gameRunning = true;
        this.currentStep = 0;
        this.movingTrainPosition = -30;
        this.movingTrain.style.left = this.movingTrainPosition + 'px';
        
        this.startBtn.disabled = true;
        this.startBtn.textContent = '游戏中...';
        
        this.runGameSequence();
    }

    async runGameSequence() {
        for (let i = 0; i < this.placedTrains.length; i++) {
            const train = this.placedTrains[i];
            this.currentStep = i + 1;
            this.currentStepSpan.textContent = this.currentStep;
            
            // 移动火车到当前位置
            await this.moveTrainToPosition(i);
            
            // 高亮当前火车
            train.element.classList.add('active');
            
            // 等待2秒显示步骤
            await this.sleep(2000);
            
            // 取消高亮
            train.element.classList.remove('active');
        }
        
        // 游戏结束
        this.gameRunning = false;
        this.startBtn.disabled = false;
        this.startBtn.textContent = '开始游戏';
        alert('游戏完成！所有火车都已检查完毕。');
    }

    async moveTrainToPosition(position) {
        const trackWidth = this.placementTrack.offsetWidth;
        const trainWidth = 40;
        const targetPosition = (position * (trackWidth / this.placedTrains.length)) - trainWidth;
        
        return new Promise((resolve) => {
            this.movingTrain.style.left = targetPosition + 'px';
            setTimeout(resolve, 2000); // 等待动画完成
        });
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    restartGame() {
        // 重置游戏状态
        this.gameRunning = false;
        this.currentStep = 0;
        this.movingTrainPosition = -30;
        this.movingTrain.style.left = this.movingTrainPosition + 'px';
        
        // 清空放置的火车
        this.placedTrains = [];
        this.placedTrainsContainer.innerHTML = '';
        
        // 重置按钮
        this.startBtn.disabled = false;
        this.startBtn.textContent = '开始游戏';
        
        // 重置步骤指示器
        this.currentStepSpan.textContent = '0';
        
        // 关闭弹窗
        this.modal.style.display = 'none';
        
        alert('游戏已重置！');
    }
}

// 初始化游戏
document.addEventListener('DOMContentLoaded', () => {
    new TrainGame();
});