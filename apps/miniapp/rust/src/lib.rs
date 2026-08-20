//! WeChat Mini Program WebAssembly boundary for the shared PDF outline core.

use std::ptr;

use outline_core::pdf_outline::io::{get_outline_from_bytes, set_outline_on_bytes};
use outline_core::pdf_outline::model::{Bookmark, ViewScaleType};
use serde::{Deserialize, Serialize};

const RESULT_OUTLINE: i32 = 1;
const RESULT_PDF: i32 = 2;
const RESULT_ERROR: i32 = 3;
const RESULT_INTERNAL_ERROR: i32 = 4;
const STAGE_COMPLETE: u32 = 100;
const IO_HEADER_LENGTH: u32 = 24;
const ENTRY_COMPLETE: u32 = 0x514f_0001;
const PROBE_COMPLETE: u32 = 0x514f_0002;

enum OperationResult {
    Outline(Vec<u8>),
    Pdf(Vec<u8>),
    Error(Vec<u8>),
    InternalError,
}

#[derive(Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum WasmError {
    Error { code: ErrorCode, message: String },
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
enum ErrorCode {
    InvalidPdf,
    InvalidOutline,
    PdfWriteFailed,
    SerializationFailed,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WriteRequest {
    outline: Bookmark,
    offset: i32,
}

#[unsafe(no_mangle)]
pub extern "C" fn qo_alloc(length: u32) -> u32 {
    if length == 0 {
        return 0;
    }
    let allocation = vec![0_u8; length as usize].into_boxed_slice();
    Box::into_raw(allocation) as *mut u8 as u32
}

#[unsafe(no_mangle)]
pub extern "C" fn qo_probe(io_pointer: u32) -> u32 {
    write_descriptor(io_pointer, RESULT_INTERNAL_ERROR, 0, 0, 77);
    PROBE_COMPLETE
}

#[unsafe(no_mangle)]
/// # Safety
///
/// `pointer` and `length` must describe an allocation returned by `qo_alloc` that has not been
/// released before.
pub unsafe extern "C" fn qo_dealloc(pointer: u32, length: u32) {
    if pointer == 0 || length == 0 {
        return;
    }
    let slice = ptr::slice_from_raw_parts_mut(pointer as *mut u8, length as usize);
    // SAFETY: pointer and length come from qo_alloc and are released exactly once by the caller.
    unsafe { drop(Box::from_raw(slice)) };
}

#[unsafe(no_mangle)]
/// # Safety
///
/// `io_pointer` must point to a 24-byte header followed by the PDF bytes. The PDF length is stored
/// at header offset 16.
pub unsafe extern "C" fn qo_read_outline(io_pointer: u32) -> u32 {
    write_descriptor(io_pointer, RESULT_INTERNAL_ERROR, 0, 0, 1);
    // SAFETY: the exported boundary validates the shared I/O block before delegating.
    unsafe { read_outline(io_pointer) }
}

#[inline(never)]
unsafe fn read_outline(io_pointer: u32) -> u32 {
    let pdf_length = read_u32(io_pointer + 16);
    let pdf_pointer = io_pointer + IO_HEADER_LENGTH;
    // SAFETY: the caller initializes the complete I/O block before invoking the export.
    let pdf = unsafe { std::slice::from_raw_parts(pdf_pointer as *const u8, pdf_length as usize) };
    write_stage(io_pointer, 2);
    match get_outline_from_bytes(pdf, 0) {
        Ok(document) => {
            write_stage(io_pointer, 3);
            match serde_json::to_vec(&document) {
                Ok(json) => write_result(io_pointer, OperationResult::Outline(json)),
                Err(error) => write_error(
                    io_pointer,
                    ErrorCode::SerializationFailed,
                    error.to_string(),
                ),
            }
        }
        Err(error) => write_error(io_pointer, ErrorCode::InvalidPdf, error.to_string()),
    }
    ENTRY_COMPLETE
}

#[unsafe(no_mangle)]
/// # Safety
///
/// `io_pointer` must point to a 24-byte header followed by PDF and outline JSON bytes. Their lengths
/// are stored at header offsets 16 and 20.
pub unsafe extern "C" fn qo_write_outline(io_pointer: u32) -> u32 {
    write_descriptor(io_pointer, RESULT_INTERNAL_ERROR, 0, 0, 1);
    let pdf_length = read_u32(io_pointer + 16);
    let outline_length = read_u32(io_pointer + 20);
    let pdf_pointer = io_pointer + IO_HEADER_LENGTH;
    let outline_pointer = pdf_pointer + pdf_length;
    // SAFETY: the caller initializes the complete I/O block before invoking the export.
    let pdf = unsafe { std::slice::from_raw_parts(pdf_pointer as *const u8, pdf_length as usize) };
    // SAFETY: the outline range follows the PDF bytes in the same I/O block.
    let outline_json = unsafe {
        std::slice::from_raw_parts(outline_pointer as *const u8, outline_length as usize)
    };
    write_stage(io_pointer, 2);
    let request = match serde_json::from_slice::<WriteRequest>(outline_json) {
        Ok(request) => request,
        Err(error) => {
            write_error(io_pointer, ErrorCode::InvalidOutline, error.to_string());
            return ENTRY_COMPLETE;
        }
    };

    write_stage(io_pointer, 3);
    match set_outline_on_bytes(
        pdf,
        request.outline,
        request.offset,
        ViewScaleType::None,
    ) {
        Ok(output) => write_result(io_pointer, OperationResult::Pdf(output)),
        Err(error) => write_error(io_pointer, ErrorCode::PdfWriteFailed, error.to_string()),
    }
    ENTRY_COMPLETE
}

fn write_result(descriptor_pointer: u32, result: OperationResult) {
    let (kind, bytes) = match result {
        OperationResult::Outline(bytes) => (RESULT_OUTLINE, bytes),
        OperationResult::Pdf(bytes) => (RESULT_PDF, bytes),
        OperationResult::Error(bytes) => (RESULT_ERROR, bytes),
        OperationResult::InternalError => {
            write_descriptor(
                descriptor_pointer,
                RESULT_INTERNAL_ERROR,
                0,
                0,
                STAGE_COMPLETE,
            );
            return;
        }
    };
    let length = bytes.len() as u32;
    let pointer = Box::into_raw(bytes.into_boxed_slice()) as *mut u8 as u32;
    write_descriptor(descriptor_pointer, kind, pointer, length, STAGE_COMPLETE);
}

fn write_error(descriptor_pointer: u32, code: ErrorCode, message: String) {
    let error = WasmError::Error { code, message };
    let result = match serde_json::to_vec(&error) {
        Ok(json) => OperationResult::Error(json),
        Err(_) => OperationResult::InternalError,
    };
    write_result(descriptor_pointer, result);
}

fn write_stage(descriptor_pointer: u32, stage: u32) {
    // SAFETY: the caller provides a writable 16-byte descriptor allocation.
    unsafe { ptr::write_volatile((descriptor_pointer + 12) as *mut u32, stage) };
}

fn read_u32(pointer: u32) -> u32 {
    // SAFETY: the caller initializes both lengths in the I/O header.
    unsafe { ptr::read_volatile(pointer as *const u32) }
}

fn write_descriptor(
    descriptor_pointer: u32,
    kind: i32,
    result_pointer: u32,
    result_length: u32,
    stage: u32,
) {
    // SAFETY: the caller provides a writable 16-byte descriptor allocation.
    unsafe {
        ptr::write_volatile(descriptor_pointer as *mut i32, kind);
        ptr::write_volatile((descriptor_pointer + 4) as *mut u32, result_pointer);
        ptr::write_volatile((descriptor_pointer + 8) as *mut u32, result_length);
        ptr::write_volatile((descriptor_pointer + 12) as *mut u32, stage);
    }
}
