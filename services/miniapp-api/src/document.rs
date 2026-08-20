use std::path::PathBuf;
use std::time::Instant;

use uuid::Uuid;

#[derive(Debug)]
pub struct DocumentRecord {
    pub id: Uuid,
    pub page_count: u32,
    pub input_path: PathBuf,
    pub created_at: Instant,
    pub state: DocumentState,
}

#[derive(Debug)]
pub enum DocumentState {
    Uploaded,
    Processing,
    Ready { output_path: PathBuf },
    Failed { message: String },
}

#[derive(Debug)]
pub struct ProcessingDocument {
    pub id: Uuid,
    pub page_count: u32,
    pub input_path: PathBuf,
    pub output_path: PathBuf,
}

#[derive(Debug)]
pub struct ReadyDocument {
    pub output_path: PathBuf,
}
