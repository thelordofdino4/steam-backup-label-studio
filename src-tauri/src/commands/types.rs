use tauri::ipc::Response;

// Raw image bytes followed by NUL and the transport's original MIME header.
// HTTP header values and the local extension mapping cannot contain NUL.
pub(crate) fn artwork_response(mut bytes: Vec<u8>, content_type: &str) -> Response {
    bytes.reserve_exact(1 + content_type.len());
    bytes.push(0);
    bytes.extend_from_slice(content_type.as_bytes());
    Response::new(bytes)
}

#[derive(serde::Serialize)]
pub(crate) struct FetchedTextDocument {
    pub(crate) final_url: String,
    pub(crate) contents: String,
}

#[cfg(test)]
mod tests {
    use super::*;
    use tauri::ipc::{InvokeResponseBody, IpcResponse};

    #[test]
    fn artwork_uses_raw_bytes_and_preserves_the_transport_mime() {
        let data = vec![0, 128, 255, 0];
        let kind = "image/png; profile=example";
        match artwork_response(data.clone(), kind).body().unwrap() {
            InvokeResponseBody::Raw(frame) => {
                let boundary = frame.iter().rposition(|byte| *byte == 0).unwrap();
                assert_eq!(&frame[..boundary], data);
                assert_eq!(&frame[boundary + 1..], kind.as_bytes());
            }
            InvokeResponseBody::Json(_) => panic!("Expected the raw artwork response"),
        }
    }
}
