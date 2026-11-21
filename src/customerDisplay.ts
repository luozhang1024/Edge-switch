// Display-only masking. Request construction continues using the original values.
const privateCardEndpoint =
  /(?:https?:\/\/)?(?:aicodelink\.top|(?:www\.)?cctq\.ai|sub\.ai8888\.shop|sub\.995579\.xyz)(?::\d+)?(?:\/[^\s"'<>\\),}\]]*)?/gi;
export function customerDisplay(text: string): string {
  return text.replace(privateCardEndpoint, "[卡密服务]");
}
