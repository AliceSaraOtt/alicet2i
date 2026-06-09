export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. 路由判断：如果是前端发起的 AI 生成请求
    if (url.pathname === "/api/generate" && request.method === "POST") {
      try {
        const body = await request.json();
        const userPrompt = body.prompt || "cyberpunk cat";
        const userNegativePrompt = body.negative_prompt || "";
        const model = body.model || "@cf/black-forest-labs/flux-1-schnell";

        let finalPrompt = userPrompt;
        let finalNegativePrompt = userNegativePrompt;

        // 并发进行 LLM 翻译，提升速度
        const translateTasks = [];

        // 1. 翻译正向提示词
        translateTasks.push(
            env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
                messages: [
                    { 
                      role: 'system', 
                      content: 'You are an expert image prompt engineer. Translate the user\'s input to English. Add high-quality modifiers depending on the subject. If it is a real person/photo, add: "photorealistic, ultra-realistic, highly detailed, 8k resolution, cinematic lighting, photography, shot on DSLR". If it is anime, add anime keywords. ONLY output the final English prompt string, do NOT include quotes, explanations, or conversational text.' 
                    },
                    { role: 'user', content: userPrompt }
                ]
            }).then(res => {
                if (res && res.response) finalPrompt = res.response.trim();
            }).catch(e => console.error("Positive Prompt Translation Error:", e))
        );

        // 2. 翻译负向提示词 (如果用户填了)
        if (userNegativePrompt) {
            translateTasks.push(
                env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
                    messages: [
                        { 
                          role: 'system', 
                          content: 'Translate the following negative image prompt to English. Add standard negative modifiers for image generation like "ugly, blurry, deformed, low quality, bad anatomy". ONLY output the final English string, no quotes or explanations.' 
                        },
                        { role: 'user', content: userNegativePrompt }
                    ]
                }).then(res => {
                    if (res && res.response) finalNegativePrompt = res.response.trim();
                }).catch(e => console.error("Negative Prompt Translation Error:", e))
            );
        }

        // 等待所有翻译完成
        await Promise.all(translateTasks);

        // 构造生成参数
        const aiArgs = { prompt: finalPrompt };
        if (finalNegativePrompt) {
            aiArgs.negative_prompt = finalNegativePrompt;
        }

        // 调用 Cloudflare 边缘大模型
        let response = await env.AI.run(model, aiArgs);

        let imageBytes;
        let contentType = "image/png";

        // 兼容不同模型：FLUX 模型返回的是包含 base64 数据的 JSON { image: "..." }
        if (response && response.image && typeof response.image === "string") {
          const binaryString = atob(response.image);
          imageBytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
              imageBytes[i] = binaryString.charCodeAt(i);
          }
          contentType = "image/jpeg"; // FLUX 通常生成 JPEG
        } else {
          // 其他模型（如 SDXL）直接返回二进制流
          imageBytes = response;
        }

        // 返回二进制图片数据
        return new Response(imageBytes, {
          headers: {
            "content-type": contentType,
            "Access-Control-Allow-Origin": "*" // 允许跨域
          }
        });
      } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { "content-type": "application/json" }
        });
      }
    }

    // 2. 找不到 API 路由时返回 404
    // 注意：首页 (/) 和静态文件会由 wrangler.toml 中的 assets 自动托管处理
    return new Response('Not Found', { status: 404 });
  }
};
