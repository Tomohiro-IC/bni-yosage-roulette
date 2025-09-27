class RouletteWheel {
    constructor() {
        this.canvas = document.getElementById('rouletteCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.centerX = this.canvas.width / 2;
        this.centerY = this.canvas.height / 2;
        this.radius = 270; // 180 * 1.5 = 270
        
        // 参加者リスト（デフォルト50名）
        this.participants = this.getDefaultParticipants();
        
        // ルーレット状態
        this.isSpinning = false;
        this.currentAngle = 0;
        this.targetAngle = 0;
        this.spinDuration = 5000; // 5秒固定
        this.spinStartTime = 0;
        
        // 効果音の設定
        this.soundEnabled = true;
        this.setupAudio();
        
        // 色パレット（50色対応）
        this.colors = [
            '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FECA57',
            '#FF9FF3', '#54A0FF', '#5F27CD', '#00D2D3', '#FF9F43',
            '#EE5A24', '#009432', '#0652DD', '#9C88FF', '#FFC312',
            '#C4E538', '#F0932B', '#EB4D4B', '#6C5CE7', '#74B9FF',
            '#81ECEC', '#FD79A8', '#FDCB6E', '#A29BFE', '#55A3FF',
            '#26de81', '#FC427B', '#FD79A8', '#E17055', '#00B894',
            '#0984E3', '#B2BEC3', '#DDA0DD', '#98D8C8', '#F7DC6F',
            '#BB8FCE', '#85C1E9', '#F8C471', '#82E0AA', '#F1948A',
            '#D7BDE2', '#A9DFBF', '#F9E79F', '#AED6F1', '#F5B7B1',
            '#D5A6BD', '#A3E4D7', '#FAD7A0', '#AEB6BF', '#FADBD8'
        ];
        
        // 抽選履歴
        this.history = JSON.parse(localStorage.getItem('rouletteHistory')) || [];
        
        this.init();
    }
    
    setupAudio() {
        // Web Audio APIを使用して効果音を生成
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.log('Web Audio API not supported');
            this.soundEnabled = false;
        }
    }
    
    // 回転音を生成・再生
    playSpinSound() {
        if (!this.soundEnabled || !this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        // 回転音の設定（徐々に音程が下がる）- 正確に5秒間
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(200, this.audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(35, this.audioContext.currentTime + 5.0);
        
        gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 5.0);
        
        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + 5.0);
    }
    
    // 停止時の効果音
    playStopSound() {
        if (!this.soundEnabled || !this.audioContext) return;
        
        // ベル音のような効果音
        const oscillator1 = this.audioContext.createOscillator();
        const oscillator2 = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator1.connect(gainNode);
        oscillator2.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator1.type = 'sine';
        oscillator2.type = 'sine';
        oscillator1.frequency.setValueAtTime(800, this.audioContext.currentTime);
        oscillator2.frequency.setValueAtTime(1200, this.audioContext.currentTime);
        
        gainNode.gain.setValueAtTime(0.2, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.8);
        
        oscillator1.start(this.audioContext.currentTime);
        oscillator2.start(this.audioContext.currentTime);
        oscillator1.stop(this.audioContext.currentTime + 0.8);
        oscillator2.stop(this.audioContext.currentTime + 0.8);
        
        // 追加のチャイム音
        setTimeout(() => {
            const chime = this.audioContext.createOscillator();
            const chimeGain = this.audioContext.createGain();
            
            chime.connect(chimeGain);
            chimeGain.connect(this.audioContext.destination);
            
            chime.type = 'sine';
            chime.frequency.setValueAtTime(1000, this.audioContext.currentTime);
            
            chimeGain.gain.setValueAtTime(0.15, this.audioContext.currentTime);
            chimeGain.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.5);
            
            chime.start(this.audioContext.currentTime);
            chime.stop(this.audioContext.currentTime + 0.5);
        }, 200);
    }
    
    getDefaultParticipants() {
        const defaultNames = [];
        for (let i = 1; i <= 50; i++) {
            defaultNames.push(`参加者${i}`);
        }
        return defaultNames;
    }
    
    init() {
        this.drawWheel();
        this.setupEventListeners();
        this.updateParticipantsDisplay();
        this.updateHistoryDisplay();
        
        // キャンバスサイズを画面に合わせて調整
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
    }
    
    resizeCanvas() {
        const container = document.querySelector('.roulette-wrapper');
        const maxSize = Math.min(container.offsetWidth - 40, 600); // 600pxベースに変更
        
        this.canvas.style.width = maxSize + 'px';
        this.canvas.style.height = maxSize + 'px';
    }
    
    setupEventListeners() {
        document.getElementById('spinBtn').addEventListener('click', () => this.spin());
        document.getElementById('resetBtn').addEventListener('click', () => this.reset());
        document.getElementById('soundToggleBtn').addEventListener('click', () => this.toggleSound());
        document.getElementById('editBtn').addEventListener('click', () => this.toggleEditMode());
        document.getElementById('saveBtn').addEventListener('click', () => this.saveParticipants());
        document.getElementById('cancelBtn').addEventListener('click', () => this.cancelEdit());
        document.getElementById('defaultBtn').addEventListener('click', () => this.setDefaultParticipants());
        document.getElementById('clearHistoryBtn').addEventListener('click', () => this.clearHistory());
    }
    
    toggleSound() {
        this.soundEnabled = !this.soundEnabled;
        const btn = document.getElementById('soundToggleBtn');
        if (this.soundEnabled) {
            btn.innerHTML = '<i class="fas fa-volume-up"></i> 音響ON';
            btn.classList.remove('muted');
        } else {
            btn.innerHTML = '<i class="fas fa-volume-mute"></i> 音響OFF';
            btn.classList.add('muted');
        }
    }
    
    drawWheel() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        const anglePerSegment = (2 * Math.PI) / this.participants.length;
        
        // セグメントを描画（上部から開始するよう調整）
        const startOffset = -Math.PI / 2; // 12時方向から開始
        for (let i = 0; i < this.participants.length; i++) {
            const startAngle = i * anglePerSegment + this.currentAngle + startOffset;
            const endAngle = (i + 1) * anglePerSegment + this.currentAngle + startOffset;
            
            // セグメント描画
            this.ctx.beginPath();
            this.ctx.moveTo(this.centerX, this.centerY);
            this.ctx.arc(this.centerX, this.centerY, this.radius, startAngle, endAngle);
            this.ctx.closePath();
            this.ctx.fillStyle = this.colors[i % this.colors.length];
            this.ctx.fill();
            
            // 境界線
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = 2;
            this.ctx.stroke();
            
            // テキスト描画
            this.drawText(this.participants[i], startAngle, endAngle);
        }
        
        // 中央の円（1.5倍のサイズ）
        this.ctx.beginPath();
        this.ctx.arc(this.centerX, this.centerY, 45, 0, 2 * Math.PI); // 30 * 1.5 = 45
        this.ctx.fillStyle = '#2c3e50';
        this.ctx.fill();
        this.ctx.strokeStyle = '#ffffff';
        this.ctx.lineWidth = 4; // 3 * 1.33 ≈ 4
        this.ctx.stroke();
        
        // 中央のロゴ（1.5倍のサイズ）
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = 'bold 24px "Noto Sans JP"'; // 16 * 1.5 = 24
        this.ctx.textAlign = 'center';
        this.ctx.fillText('抽選', this.centerX, this.centerY + 9); // 6 * 1.5 = 9
    }
    
    drawText(text, startAngle, endAngle) {
        const midAngle = (startAngle + endAngle) / 2;
        const textRadius = this.radius * 0.65; // テキストの距離を調整
        
        this.ctx.save();
        this.ctx.translate(this.centerX, this.centerY);
        this.ctx.rotate(midAngle);
        
        // 参加者数に応じてフォントサイズを調整（50名対応、大きなキャンバス用）
        const fontSize = Math.max(12, Math.min(24, 600 / this.participants.length));
        this.ctx.font = `bold ${fontSize}px "Noto Sans JP"`;
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        
        // 長いテキストを短縮
        let displayText = text;
        if (text.length > 6) {
            displayText = text.substring(0, 5) + '...';
        }
        
        // テキストの位置を計算
        const x = textRadius;
        const y = 0;
        
        // テキストの背景を描画（コントラストを向上）
        const metrics = this.ctx.measureText(displayText);
        const textWidth = metrics.width;
        const padding = 3;
        const bgWidth = textWidth + padding * 2;
        const bgHeight = fontSize + padding * 2;
        
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        this.ctx.fillRect(x - bgWidth/2, y - bgHeight/2, bgWidth, bgHeight);
        
        // 背景の枠線
        this.ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(x - bgWidth/2, y - bgHeight/2, bgWidth, bgHeight);
        
        // テキストを描画
        this.ctx.fillStyle = '#2c3e50';
        this.ctx.fillText(displayText, x, y);
        
        this.ctx.restore();
    }
    
    spin() {
        if (this.isSpinning) return;
        
        // Web Audio APIをユーザーインタラクションで初期化
        if (this.audioContext && this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        
        this.isSpinning = true;
        
        // 開始角度を保存
        this.startAngle = this.currentAngle;
        
        // スピン設定（5秒固定）
        const minSpins = 4;
        const maxSpins = 7;
        const spins = minSpins + Math.random() * (maxSpins - minSpins);
        const extraAngle = Math.random() * 2 * Math.PI;
        
        this.targetAngle = this.currentAngle + spins * 2 * Math.PI + extraAngle;
        this.spinStartTime = Date.now();
        
        console.log(`=== SPIN STARTED ===`);
        console.log(`Duration: ${this.spinDuration}ms, Total rotation: ${((this.targetAngle - this.startAngle) / (2 * Math.PI)).toFixed(2)} turns`);
        
        // 回転音を再生
        this.playSpinSound();
        
        // ボタンを無効化
        document.getElementById('spinBtn').disabled = true;
        document.getElementById('spinBtn').innerHTML = '<i class="fas fa-spinner fa-spin"></i> 抽選中...';
        
        this.animateSpin();
    }
    
    animateSpin() {
        const elapsed = Date.now() - this.spinStartTime;
        const progress = Math.min(elapsed / this.spinDuration, 1);
        
        if (progress < 1) {
            // easeOutCubic: 最初は速く、徐々に減速して自然に停止
            const easeOutProgress = 1 - Math.pow(1 - progress, 3);
            
            // 角度の補間（開始角度から目標角度まで）
            this.currentAngle = this.startAngle + (this.targetAngle - this.startAngle) * easeOutProgress;
            
            this.drawWheel();
            requestAnimationFrame(() => this.animateSpin());
        } else {
            // 正確に5秒後にアニメーション完了
            this.currentAngle = this.targetAngle;
            this.drawWheel();
            this.finishSpin();
        }
    }
    
    finishSpin() {
        this.isSpinning = false;
        
        console.log('=== ROULETTE STOPPED ===');
        console.log(`Actual duration: ${Date.now() - this.spinStartTime}ms (target: ${this.spinDuration}ms)`);
        
        // 当選者を決定（上部の▼矢印の位置で判定）
        const segmentAngle = (2 * Math.PI) / this.participants.length;
        
        // セグメントが上部（-π/2）から開始するように描画されているため、
        // 現在の角度から適切なセグメントインデックスを計算
        let normalizedAngle = ((-this.currentAngle) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
        
        // どのセグメントが上部の矢印位置にあるかを計算
        let winnerIndex = Math.floor(normalizedAngle / segmentAngle);
        
        // インデックスの正規化
        winnerIndex = winnerIndex % this.participants.length;
        if (winnerIndex < 0) winnerIndex += this.participants.length;
        
        const winner = this.participants[winnerIndex];
        
        // デバッグ情報
        console.log(`Final angle: ${this.currentAngle.toFixed(3)}, Normalized: ${normalizedAngle.toFixed(3)}, Segment: ${winnerIndex}, Winner: ${winner}`);
        
        // すべてを同時に実行
        this.playStopSound();
        this.showResult(winner);
        this.addToHistory(winner);
        
        // ボタンを有効化
        document.getElementById('spinBtn').disabled = false;
        document.getElementById('spinBtn').innerHTML = '<i class="fas fa-play"></i> ルーレットを回す';
        
        console.log('=== RESULT ANNOUNCED ===');
    }
    
    showResult(winner) {
        // 結果を即座に表示
        const resultElement = document.getElementById('winnerName');
        resultElement.textContent = winner;
        
        // アニメーション効果を即座に適用
        const resultContainer = document.querySelector('.result-container');
        resultContainer.classList.remove('winner-animation'); // 既存のアニメーションをクリア
        
        // 少し遅延してアニメーションを開始（DOM更新を確実にするため）
        requestAnimationFrame(() => {
            resultContainer.classList.add('winner-animation');
        });
        
        // 3秒後にアニメーション終了
        setTimeout(() => {
            resultContainer.classList.remove('winner-animation');
        }, 3000);
    }
    
    addToHistory(winner) {
        const timestamp = new Date().toLocaleString('ja-JP');
        this.history.unshift({ winner, timestamp });
        
        // 履歴は最大20件まで
        if (this.history.length > 20) {
            this.history = this.history.slice(0, 20);
        }
        
        localStorage.setItem('rouletteHistory', JSON.stringify(this.history));
        this.updateHistoryDisplay();
    }
    
    updateHistoryDisplay() {
        const historyList = document.getElementById('historyList');
        
        if (this.history.length === 0) {
            historyList.innerHTML = '<p class="no-history">まだ抽選が行われていません</p>';
            return;
        }
        
        const historyHTML = this.history.map((item, index) => `
            <div class="history-item">
                <span class="history-number">#${index + 1}</span>
                <span class="history-winner">${item.winner}</span>
                <span class="history-time">${item.timestamp}</span>
            </div>
        `).join('');
        
        historyList.innerHTML = historyHTML;
    }
    
    clearHistory() {
        if (confirm('抽選履歴をすべて削除しますか？')) {
            this.history = [];
            localStorage.removeItem('rouletteHistory');
            this.updateHistoryDisplay();
        }
    }
    
    reset() {
        if (this.isSpinning) return;
        
        this.currentAngle = 0;
        this.drawWheel();
        
        document.getElementById('winnerName').textContent = 'ルーレットを回してください';
        document.querySelector('.result-container').classList.remove('winner-animation');
    }
    
    toggleEditMode() {
        const display = document.getElementById('participantsDisplay');
        const edit = document.getElementById('participantsEdit');
        const textarea = document.getElementById('participantsTextarea');
        
        if (edit.style.display === 'none') {
            display.style.display = 'none';
            edit.style.display = 'block';
            // カンマ区切りで表示
            textarea.value = this.participants.join(', ');
            textarea.focus();
        } else {
            display.style.display = 'block';
            edit.style.display = 'none';
        }
    }
    
    saveParticipants() {
        const textarea = document.getElementById('participantsTextarea');
        // カンマ区切りで分割し、前後の空白を除去
        const names = textarea.value.split(',').map(name => name.trim()).filter(name => name !== '');
        
        if (names.length === 0) {
            alert('参加者名を入力してください。');
            return;
        }
        
        if (names.length > 50) {
            alert('参加者は50名までです。');
            return;
        }
        
        this.participants = names;
        this.updateParticipantsDisplay();
        this.drawWheel();
        
        document.getElementById('participantsDisplay').style.display = 'block';
        document.getElementById('participantsEdit').style.display = 'none';
    }
    
    cancelEdit() {
        document.getElementById('participantsDisplay').style.display = 'block';
        document.getElementById('participantsEdit').style.display = 'none';
    }
    
    setDefaultParticipants() {
        document.getElementById('participantsTextarea').value = this.getDefaultParticipants().join(', ');
    }
    
    updateParticipantsDisplay() {
        const display = document.getElementById('participantsDisplay');
        
        // 表示をクリア
        display.innerHTML = '';
        
        // 各参加者を個別に要素として追加
        this.participants.forEach((name, index) => {
            const safeName = name.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
            
            const participantElement = document.createElement('span');
            participantElement.className = 'participant-item';
            participantElement.style.backgroundColor = this.colors[index % this.colors.length];
            participantElement.textContent = safeName;
            
            display.appendChild(participantElement);
        });
        
        // ヘッダーの参加者数を更新
        const headerElement = document.querySelector('.participants-section .section-header h2');
        if (headerElement) {
            headerElement.innerHTML = `<i class="fas fa-users"></i> 参加者リスト (${this.participants.length}名)`;
        }
    }
}

// アプリケーション開始
document.addEventListener('DOMContentLoaded', () => {
    window.roulette = new RouletteWheel();
});