// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The device ID the app's own server counts devices by: a SHA-256 over the IDs the PC's
//! board carries. The IDs themselves never leave the PC.

use std::sync::OnceLock;

use sha2::{Digest, Sha256};

/// Hashed in front of the hardware IDs, so the result matches no other program's hash of them.
const PREFIX: &[u8] = b"moongazer-device-v1\n";

/// 64 lowercase hexadecimal digits, the same for every build of the app on this PC; `None`
/// on a PC that gives nothing to tell it by.
pub fn id() -> Option<&'static str> {
    static ID: OnceLock<Option<String>> = OnceLock::new();
    ID.get_or_init(|| hardware().map(|ids| hash(&ids)))
        .as_deref()
}

fn hash(hardware: &[u8]) -> String {
    let mut sha = Sha256::new();
    sha.update(PREFIX);
    sha.update(hardware);
    sha.finalize()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

#[cfg(windows)]
fn hardware() -> Option<Vec<u8>> {
    board_or(crate::win::firmware::smbios(), machine_guid)
}

/// The board's IDs, or `installation`'s when the firmware cannot be read or names none.
#[cfg(any(windows, test))]
fn board_or(
    raw: Option<Vec<u8>>,
    installation: impl FnOnce() -> Option<Vec<u8>>,
) -> Option<Vec<u8>> {
    raw.and_then(|raw| smbios::board(&raw))
        .or_else(installation)
}

/// The ID Windows gave this installation, for a board whose maker set none.
#[cfg(windows)]
fn machine_guid() -> Option<Vec<u8>> {
    let guid: String = winreg::RegKey::predef(winreg::enums::HKEY_LOCAL_MACHINE)
        .open_subkey(r"SOFTWARE\Microsoft\Cryptography")
        .and_then(|key| key.get_value("MachineGuid"))
        .ok()?;
    let guid = guid.trim().to_ascii_lowercase();
    (!guid.is_empty()).then(|| guid.into_bytes())
}

/// Linux lets only root read the board's IDs, so the ID this installation got stands in.
#[cfg(target_os = "linux")]
fn hardware() -> Option<Vec<u8>> {
    machine_id(&std::fs::read("/etc/machine-id").ok()?)
}

/// The 32 hexadecimal digits of an `/etc/machine-id`.
#[cfg(any(target_os = "linux", test))]
fn machine_id(file: &[u8]) -> Option<Vec<u8>> {
    let id = file.trim_ascii();
    (id.len() == 32
        && id.iter().all(u8::is_ascii_hexdigit)
        && id.iter().any(|&digit| digit != b'0'))
    .then(|| id.to_ascii_lowercase())
}

/// Reading Windows' raw SMBIOS data.
#[cfg(any(windows, test))]
mod smbios {
    pub(super) const SYSTEM: u8 = 1;
    pub(super) const BASEBOARD: u8 = 2;
    pub(super) const END: u8 = 127;
    /// Where a system structure's UUID is, and a baseboard structure's serial number string.
    const UUID: std::ops::Range<usize> = 8..24;
    const SERIAL: usize = 7;

    /// The system UUID and the baseboard serial numbers in Windows' raw SMBIOS data. Values a
    /// maker never filled in are left out: every board of that kind carries the same ones.
    pub(super) fn board(raw: &[u8]) -> Option<Vec<u8>> {
        // Windows puts 8 bytes of its own in front of the structures.
        let mut rest = raw.get(8..)?;
        let mut ids = Vec::new();
        while let [kind, len, ..] = *rest {
            let len = usize::from(len);
            if kind == END || len < 4 || len > rest.len() {
                break;
            }
            let (fields, tail) = rest.split_at(len);
            // The structure's strings follow it, each ending in a NUL; one more NUL ends them.
            let Some(end) = tail.windows(2).position(|pair| pair == [0, 0]) else {
                break;
            };
            let strings = &tail[..end];
            rest = &tail[end + 2..];
            if kind == SYSTEM {
                ids.extend(
                    fields
                        .get(UUID)
                        .and_then(|uuid| <[u8; 16]>::try_from(uuid).ok())
                        .filter(uuid_set)
                        .into_iter()
                        .flatten(),
                );
            } else if kind == BASEBOARD {
                // Strings count from 1; 0 is none.
                let serial = fields
                    .get(SERIAL)
                    .and_then(|&index| usize::from(index).checked_sub(1))
                    .and_then(|index| strings.split(|&byte| byte == 0).nth(index))
                    .map(<[u8]>::trim_ascii)
                    .filter(|serial| serial_set(serial));
                ids.extend(serial.into_iter().flatten());
            }
        }
        (!ids.is_empty()).then_some(ids)
    }

    /// The UUIDs firmware ships with when the maker writes none, in the usual form.
    pub(super) const STOCK_UUIDS: [u128; 15] = [
        0x00000000_0000_0000_0807_060504030201,
        0x03000200_0400_0500_0006_000700080009,
        0x03020100_0504_0706_0809_0a0b0c0d0e0f,
        0x07090201_0103_0301_0807_060504030201,
        0x10000000_0000_8000_0040_000000000000,
        0x11111111_2222_3333_4444_555555555555,
        0x12345678_1234_5678_90ab_cddeefaabbcc,
        0x3b903780_4f79_1018_816e_aeb2724778a7,
        // A Dell without a service tag, and one with spaces for it.
        0x4c4c4544_0000_2010_8020_80c04f202020,
        0x4c4c4544_0020_2010_8020_a0c04f202020,
        0x6ab5b300_538d_1014_9fb5_b0684d007b53,
        0x890e2d14_cacd_45d1_ae66_bc80e8bfeb0f,
        0x8e275844_178f_44a8_aceb_a7d7e5178c63,
        0xdc698397_fa54_4cf2_82c8_b1b5307a6a7f,
        0xffffffff_ffff_0000_0000_000000000000,
    ];

    /// All zeros and all ones are the standard's own "not set" and "not present".
    fn uuid_set(uuid: &[u8; 16]) -> bool {
        // The standard has the first three parts with their bytes the other way round; some
        // firmware stores the very same stock UUID as it is written.
        let mut turned = *uuid;
        turned[..4].reverse();
        turned[4..6].reverse();
        turned[6..8].reverse();
        // Some boards set the first part only and leave all ones behind it.
        let part_set = uuid[4..].iter().any(|&byte| byte != 0xff);
        let stock = [*uuid, turned].map(|bytes| STOCK_UUIDS.contains(&u128::from_be_bytes(bytes)));
        uuid.iter().any(|&byte| byte != uuid[0]) && part_set && stock == [false, false]
    }

    /// The serial numbers firmware ships with, by their letters and digits in lowercase:
    /// boards differ in the rest ("To be filled by O.E.M", "Default-string").
    pub(super) const STOCK_SERIALS: [&str; 37] = [
        "defaultstring",
        "tobefilledbyoem",
        "empty",
        "invalid",
        "unknown",
        "unknow",
        "nullstring",
        "notspecified",
        "notapplicable",
        "notavailable",
        "notpresent",
        "notinstalled",
        "notsettable",
        "tobesetbyoem",
        "enterserial",
        "serial",
        "serialnumber",
        "systemserial",
        "baseboardserialnumber",
        "chassisserialnumber",
        "type2boardserialnumber",
        "systemserialnumber",
        "systemserialnumb",
        "serialnumberxxxxxx",
        "oemserial",
        "iatpass",
        "tulipcomputers",
        "123456789000",
        "123490en400015",
        "sn12345",
        "sn1234567890",
        "sn123456fvgv3i0b8o5n6n7k",
        "mb1234567890",
        "sys1234567890",
        "sys9876543210",
        "bsn12345678901234567",
        "ssn12345678901234567",
    ];
    /// Fewer letters and digits than this ("N/A", "None", "EVAL", "1.0") tell no board from
    /// another.
    const SHORT: usize = 5;

    /// Whether a maker filled `serial` in. Doubtful ones count as not: the UUID or the
    /// installation still tells the PC, while a stock one taken as set can give two PCs one ID.
    fn serial_set(serial: &[u8]) -> bool {
        let kept: Vec<u8> = serial
            .iter()
            .filter(|byte| byte.is_ascii_alphanumeric())
            .map(u8::to_ascii_lowercase)
            .collect();
        let pairs = || kept.iter().zip(kept.iter().skip(1));
        // "0000000", "xxxxxxx"
        let one_repeated = pairs().all(|(a, b)| a == b);
        // "0123456789", "12345678901"
        let counts_up = pairs().all(|(&a, &b)| b == if a == b'9' { b'0' } else { a + 1 });
        // "0000001", "1000000"
        let zeros_and_ones = kept.iter().all(|byte| matches!(byte, b'0' | b'1'));
        kept.len() >= SHORT
            && !one_repeated
            && !counts_up
            && !zeros_and_ones
            && !STOCK_SERIALS.iter().any(|stock| kept == stock.as_bytes())
    }
}

#[cfg(test)]
mod tests {
    use super::smbios::{BASEBOARD, END, STOCK_SERIALS, STOCK_UUIDS, SYSTEM, board};
    use super::*;

    /// Raw SMBIOS data as Windows returns it: its header, then each structure with its strings.
    fn smbios(structures: &[(u8, &[u8], &[&str])]) -> Vec<u8> {
        let mut raw = vec![0, 3, 3, 0, 0, 0, 0, 0];
        for &(kind, fields, strings) in structures {
            raw.extend([kind, fields.len() as u8 + 4, 0, 0]);
            raw.extend(fields);
            for string in strings {
                raw.extend(string.as_bytes());
                raw.push(0);
            }
            raw.extend(if strings.is_empty() {
                &[0, 0][..]
            } else {
                &[0]
            });
        }
        raw
    }

    /// A UUID as the standard has firmware store it.
    fn stored(uuid: u128) -> [u8; 16] {
        let [a, b, c, d, e, f, g, h, rest @ ..] = uuid.to_be_bytes();
        let mut bytes = [d, c, b, a, f, e, h, g, 0, 0, 0, 0, 0, 0, 0, 0];
        bytes[8..].copy_from_slice(&rest);
        bytes
    }

    /// A system structure's fields after its header: four string indexes, then the UUID.
    fn system(uuid: [u8; 16]) -> Vec<u8> {
        [&[1, 2, 3, 4][..], &uuid].concat()
    }

    const MADE_UP: [u8; 16] = [
        0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77, 0x88, 0x99, 0xaa, 0xbb, 0xcc, 0xdd, 0xee, 0xff,
        0x01,
    ];
    const NAMES: [&str; 4] = ["Maker", "Model", "1.0", "Default string"];

    #[test]
    fn the_id_is_a_lowercase_sha256_of_the_prefix_and_the_hardware_ids() {
        // SHA-256 of "moongazer-device-v1\nmade-up board".
        assert_eq!(
            hash(b"made-up board"),
            "5ea90dc8490d5e915087ddfc41362cea5306e70f9467166a59b9cc8294f89bbd"
        );
    }

    #[test]
    fn this_pc_gets_an_id_the_server_takes() {
        if let Some(id) = id() {
            assert_eq!(id.len(), 64);
            assert!(
                id.bytes()
                    .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
            );
        }
    }

    #[test]
    fn a_board_is_told_by_its_uuid_and_its_serial_number() {
        let fields = system(MADE_UP);
        let both = smbios(&[
            (0, &[0; 14], &["Vendor"]),
            (SYSTEM, &fields, &NAMES),
            (
                BASEBOARD,
                &[1, 2, 3, 4],
                &["Maker", "Board", "1.0", " MB-0042 "],
            ),
            (END, &[], &[]),
            // Left over after the end: not this board's.
            (BASEBOARD, &[1, 2, 3, 0, 1], &["MB-0043"]),
        ]);
        assert_eq!(board(&both).unwrap(), [&MADE_UP[..], b"MB-0042"].concat());
        let uuid_only = smbios(&[
            (SYSTEM, &fields, &NAMES),
            (BASEBOARD, &[1, 2, 3, 0], &NAMES),
        ]);
        assert_eq!(board(&uuid_only).unwrap(), MADE_UP);
    }

    #[test]
    fn values_no_maker_filled_in_tell_no_board() {
        let with = |uuid, serial| {
            board(&smbios(&[
                (SYSTEM, &system(uuid), &NAMES),
                (BASEBOARD, &[1, 2, 3, 4], &["Maker", "Board", "1.0", serial]),
            ]))
        };
        for uuid in [[0; 16], [0xff; 16], [1; 16]]
            .into_iter()
            .chain(STOCK_UUIDS.map(stored))
            .chain(STOCK_UUIDS.map(u128::to_be_bytes))
        {
            assert_eq!(with(uuid, "Default string"), None);
        }
        for serial in [
            "To Be Filled By O.E.M.",
            "To be filled by O.E.M",
            "Default-string",
            "DefaultString",
            "INVALID",
            "Type2 - Board Serial Number",
            "BSN12345678901234567",
            "123490EN400015",
            "SN-123456fvgv3i0b8o5n6n7k",
            "Serial Number xxxxxx",
            "00000000",
            "........",
            "NNNNNNN",
            "0123456789",
            "12345678901",
            "0000001",
            "1.0",
            "1.0.0",
            "N/A",
            "EVAL",
            "   ",
            "x",
        ]
        .into_iter()
        .chain(STOCK_SERIALS)
        {
            assert_eq!(with([0; 16], serial), None, "{serial}");
        }
        // Real ones have dots and slashes in them, and are taken as the firmware has them.
        for serial in [
            "MB-0042",
            ".1ABC2D3.CN0011223344.",
            "/1ABC2D3/CN00112/",
            "100200300",
        ] {
            assert_eq!(with([0; 16], serial).unwrap(), serial.as_bytes());
        }
    }

    #[test]
    fn stock_serials_are_written_as_they_are_compared() {
        for stock in STOCK_SERIALS {
            let compared = |c: char| c.is_ascii_lowercase() || c.is_ascii_digit();
            assert!(stock.chars().all(compared), "{stock}");
        }
    }

    #[test]
    fn a_stock_uuid_is_told_by_the_bytes_the_firmware_has() {
        let told = |uuid| board(&smbios(&[(SYSTEM, &system(uuid), &NAMES)]));
        for stock in [
            // 12345678-1234-5678-90ab-cddeefaabbcc, both ways firmware stores it.
            *b"\x78\x56\x34\x12\x34\x12\x78\x56\x90\xab\xcd\xde\xef\xaa\xbb\xcc",
            *b"\x12\x34\x56\x78\x12\x34\x56\x78\x90\xab\xcd\xde\xef\xaa\xbb\xcc",
            // 03000200-0400-0500-0006-000700080009, which other firmware shows as 00020003-...
            [0, 2, 0, 3, 0, 4, 0, 5, 0, 6, 0, 7, 0, 8, 0, 9],
            [3, 0, 2, 0, 4, 0, 5, 0, 0, 6, 0, 7, 0, 8, 0, 9],
            // A Dell's has its service tag in it: here none, then spaces.
            *b"DELL\0\0\x10\x20\x80\x20\x80\xc0\x4f\x20\x20\x20",
            *b"DELL\x20\0\x10\x20\x80\x20\xa0\xc0\x4f\x20\x20\x20",
            *b"\xff\xff\xff\xff\xff\xff\0\0\0\0\0\0\0\0\0\0",
            *b"\0\0\0\0\0\0\0\0\x08\x07\x06\x05\x04\x03\x02\x01",
            // Made up but for the ones behind the first part.
            *b"\x12\x34\x56\x78\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff",
        ] {
            assert_eq!(told(stock), None, "{stock:02x?}");
        }
        let tagged = *b"DELL\x42\0\x10\x43\x80\x31\xc1\xc0\x4f\x32\x33\x34";
        assert_eq!(told(tagged).unwrap(), tagged);
    }

    #[test]
    fn the_installation_stands_in_only_for_a_board_without_ids() {
        let installation = || Some(b"made-up installation".to_vec());
        let set = smbios(&[(SYSTEM, &system(MADE_UP), &NAMES)]);
        let stock = smbios(&[
            (SYSTEM, &system(stored(STOCK_UUIDS[0])), &NAMES),
            (BASEBOARD, &[1, 2, 3, 4], &NAMES),
        ]);
        assert_eq!(board_or(Some(set), installation).unwrap(), MADE_UP);
        assert_eq!(board_or(Some(stock.clone()), installation), installation());
        assert_eq!(board_or(None, installation), installation());
        assert_eq!(board_or(Some(stock), || None), None);
    }

    #[test]
    fn broken_smbios_data_tells_no_board() {
        let whole = smbios(&[(SYSTEM, &system(MADE_UP), &NAMES)]);
        for cut in 0..whole.len() - 1 {
            assert_eq!(board(&whole[..cut]), None, "{cut}");
        }
        // A structure shorter than its own header.
        assert_eq!(
            board(&[0, 3, 3, 0, 0, 0, 0, 0, SYSTEM, 2, 0, 0, 0, 0]),
            None
        );
    }

    #[test]
    fn a_machine_id_is_32_hexadecimal_digits() {
        let id = b"0123456789ABCDEF0123456789abcdef\n";
        assert_eq!(machine_id(id).unwrap(), b"0123456789abcdef0123456789abcdef");
        for bad in [
            &b""[..],
            b"0123",
            &[b'0'; 32],
            b"0123456789abcdef0123456789abcdeg",
            // What systemd leaves there until the first start.
            b"uninitialized\n",
        ] {
            assert_eq!(machine_id(bad), None);
        }
    }
}
