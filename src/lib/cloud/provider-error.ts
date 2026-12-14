/** Classify upstream errors without exposing their arbitrary text or credentials. */
export function providerErrorMessage(status: number, body: string): string {
  let detail = '';
  try {
    const parsed = JSON.parse(body);
    detail = typeof parsed?.error?.message === 'string' ? parsed.error.message.toLowerCase() : '';
  } catch { /* Non-JSON errors use the status fallback. */ }
  const prefix = `Provider rejected the connection (${status}).`;
  if (/api.?key.*(invalid|not valid|expired)|invalid.*api.?key/.test(detail)) return `${prefix} API Key 無效或已過期，請確認 Google AI Studio 的 Key。`;
  if (/api.?key.*(leaked|blocked)|reported as leaked/.test(detail)) return `${prefix} API Key 已被供應商封鎖，請在供應商後台重新建立。`;
  if (/location|region|country/.test(detail)) return `${prefix} 目前服務地區不受支援。`;
  if (/billing|free tier/.test(detail)) return `${prefix} 請在供應商後台確認帳單與免費方案使用資格。`;
  if (/temperature|top_p|top_k/.test(detail)) return `${prefix} 模型不接受目前的取樣參數。`;
  if (/max.?output.?tokens|max_tokens|thinking.?budget|thinking.?level/.test(detail)) return `${prefix} 模型不接受目前的輸出長度或推理參數。`;
  if (/api.*(disabled|not.*enabled)|has not been used/.test(detail)) return `${prefix} Google 專案尚未啟用所需 API。`;
  if (/model.*(not found|not supported|not available)/.test(detail)) return `${prefix} 請確認模型名稱與此 Key 的模型存取權限。`;
  return `${prefix} 請確認 API Key、模型名稱與供應商專案設定。`;
}
