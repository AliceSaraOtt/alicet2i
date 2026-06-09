// 当页面加载完成后执行
document.addEventListener('DOMContentLoaded', () => {
    const generateBtn = document.getElementById('generateBtn');
    const promptInput = document.getElementById('promptInput');
    const negativePromptInput = document.getElementById('negativePromptInput');
    const modelSelect = document.getElementById('modelSelect');
    const resultArea = document.getElementById('resultArea');
    const btnText = generateBtn.querySelector('.btn-text');
    const btnIcon = generateBtn.querySelector('.btn-icon');

    // 绑定点击事件
    generateBtn.addEventListener('click', async () => {
        const prompt = promptInput.value.trim();
        const negative_prompt = negativePromptInput.value.trim();
        const model = modelSelect.value;
        
        if (!prompt) {
            alert('请先输入正面提示词！');
            return;
        }

        // 切换为加载状态
        setLoadingState(true);

        try {
            // 调用 Worker 的 API 接口，发送提示词
            const response = await fetch('/api/generate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ prompt, negative_prompt, model })
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({ error: '生成请求失败' }));
                throw new Error(errData.error || `HTTP Error: ${response.status}`);
            }

            // AI 服务直接返回图片二进制流
            const blob = await response.blob();
            const imageUrl = URL.createObjectURL(blob);
            displayImage(imageUrl);
            
        } catch (error) {
            console.error('生成出错:', error);
            displayMessage(`图片生成失败：${error.message}\n请检查后端报错或网络。`, true);
        } finally {
            // 恢复按钮状态
            setLoadingState(false);
        }
    });

    function setLoadingState(isLoading) {
        if (isLoading) {
            generateBtn.disabled = true;
            btnText.textContent = '正在注入灵魂...';
            btnIcon.textContent = '⏳';
            resultArea.classList.remove('has-image');
            resultArea.innerHTML = `
                <div class="loading-state">
                    <div class="spinner"></div>
                    <p>AI 正在全力作画，中英文双重翻译转换中...</p>
                    <p style="font-size: 0.85rem; opacity: 0.7; margin-top: 0.5rem">这可能需要 5-15 秒钟</p>
                </div>
            `;
        } else {
            generateBtn.disabled = false;
            btnText.textContent = '开始生成图片';
            btnIcon.textContent = '✨';
        }
    }

    function displayMessage(msg, isError = false) {
        resultArea.classList.remove('has-image');
        resultArea.innerHTML = `
            <div class="${isError ? 'error-text' : 'success-text'}">
                <pre>${msg}</pre>
            </div>
        `;
    }

    function displayImage(url) {
        resultArea.classList.add('has-image');
        resultArea.innerHTML = `
            <div class="image-wrapper">
                <img src="${url}" alt="生成的图片" />
                <div class="image-actions">
                    <a href="${url}" download="alice-ai-artwork.png" class="btn-download">
                        📥 下载高清原图
                    </a>
                </div>
            </div>
        `;
    }
});
