use async_trait::async_trait;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StreamChunk {
    pub data: String,
    pub is_error: bool,
}

#[async_trait]
pub trait AgentAdapter: Send + Sync {
    fn name(&self) -> &'static str;
    async fn execute_prompt(
        &self,
        prompt: &str,
        cli_path: &str,
        on_chunk: Box<dyn Fn(StreamChunk) + Send + Sync>,
    ) -> Result<String, String>;
}
