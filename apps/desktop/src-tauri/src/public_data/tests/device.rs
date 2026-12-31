// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

use std::io::Read;

use super::*;

const ID: &str = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

fn identified() -> Client {
    let _ = rustls::crypto::ring::default_provider().install_default();
    manifest::client(Some(ID)).no_proxy().build().unwrap()
}

/// Answers one request with `status`, and hands back the request with its body.
fn take(status: &'static str) -> (Url, thread::JoinHandle<String>) {
    let server = TcpListener::bind("127.0.0.1:0").unwrap();
    let url = Url::parse(&format!(
        "http://{}/global/v1/",
        server.local_addr().unwrap()
    ))
    .unwrap();
    let handle = thread::spawn(move || {
        let (mut socket, _) = server.accept().unwrap();
        let mut reader = BufReader::new(&socket);
        let mut head = String::new();
        while reader.read_line(&mut head).unwrap() > 2 {}
        let length = head
            .lines()
            .find_map(|line| {
                line.to_ascii_lowercase()
                    .strip_prefix("content-length: ")?
                    .parse()
                    .ok()
            })
            .unwrap_or(0);
        let mut body = vec![0; length];
        reader.read_exact(&mut body).unwrap();
        let reply = format!("HTTP/1.1 {status}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
        socket.write_all(reply.as_bytes()).unwrap();
        head + &String::from_utf8(body).unwrap()
    });
    (url, handle)
}

#[test]
fn requests_carry_the_device_id_only_while_the_player_lets_them() {
    tauri::async_runtime::block_on(async {
        let dir = tempfile::tempdir().unwrap();
        let root = Url::parse("http://127.0.0.1:9/global/v1/").unwrap();
        let mut service = manifest::Service::new(client(), root, dir.path().into());
        service.identified = Some(identified());
        for (on, carried) in [(true, true), (false, false)] {
            let (url, sent) = serve("200 OK", MAP);
            request::<Index>(service.client(on), url, None)
                .await
                .unwrap();
            let sent = sent.join().unwrap().to_ascii_lowercase();
            assert_eq!(sent.contains(&format!("x-moongazer-id: {ID}")), carried);
            assert_eq!(sent.contains("x-moongazer-id"), carried);
        }
        // A PC without an ID sends none either way.
        service.identified = None;
        let (url, sent) = serve("200 OK", MAP);
        request::<Index>(service.client(true), url, None)
            .await
            .unwrap();
        assert!(
            !sent
                .join()
                .unwrap()
                .to_ascii_lowercase()
                .contains("x-moongazer-id")
        );
    });
}

#[test]
fn an_error_report_is_posted_as_json_with_the_device_id() {
    tauri::async_runtime::block_on(async {
        let client = identified();
        let body = br#"{"app_version":"0.0.0","os_build":"made up","errors":[]}"#;
        for status in ["200 OK", "429 Too Many Requests", "404 Not Found"] {
            let (root, sent) = take(status);
            let answer = manifest::post(&client, root.join("errors").unwrap(), body.to_vec()).await;
            assert_eq!(answer, status[..3].parse().ok());
            let sent = sent.join().unwrap();
            assert!(sent.starts_with("POST /global/v1/errors HTTP/1.1"));
            assert!(sent.ends_with(std::str::from_utf8(body).unwrap()));
            let head = sent.to_ascii_lowercase();
            assert!(head.contains("content-type: application/json"));
            assert!(head.contains(&format!("x-moongazer-id: {ID}")));
            assert!(head.contains("user-agent: moongazer/"));
        }
        // Nothing listens here.
        let closed = TcpListener::bind("127.0.0.1:0")
            .unwrap()
            .local_addr()
            .unwrap();
        let url = Url::parse(&format!("http://{closed}/global/v1/errors")).unwrap();
        assert_eq!(manifest::post(&client, url, body.to_vec()).await, None);
    });
}
