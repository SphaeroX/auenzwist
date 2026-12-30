//! Writes and reads the state as 32-bit words. Saves and checksums both use these words,
//! so whatever counts for one counts for the other.

use crate::checksum::{fold, xxh64};
use crate::math::Point;

/// The words do not make sense.
#[derive(Debug)]
pub(crate) struct Damaged;

pub(crate) struct Reader<'a> {
    words: &'a [i32],
}

impl<'a> Reader<'a> {
    pub fn new(words: &'a [i32]) -> Self {
        Self { words }
    }

    pub fn word(&mut self) -> Result<i32, Damaged> {
        let (&word, rest) = self.words.split_first().ok_or(Damaged)?;
        self.words = rest;
        Ok(word)
    }

    /// Length of a list, at most the number of words left. Every entry has at least one word.
    pub fn length(&mut self) -> Result<usize, Damaged> {
        let length = usize::try_from(self.word()?).map_err(|_| Damaged)?;
        (length <= self.words.len())
            .then_some(length)
            .ok_or(Damaged)
    }

    pub fn take(&mut self, length: usize) -> Result<&'a [i32], Damaged> {
        let (taken, rest) = self.words.split_at_checked(length).ok_or(Damaged)?;
        self.words = rest;
        Ok(taken)
    }

    pub fn left(&self) -> usize {
        self.words.len()
    }

    /// The word that `word` would take.
    pub fn next(&self) -> Option<i32> {
        self.words.first().copied()
    }

    pub fn is_empty(&self) -> bool {
        self.words.is_empty()
    }
}

pub(crate) trait Stored: Sized {
    fn write(&self, out: &mut Vec<i32>);
    fn read(input: &mut Reader) -> Result<Self, Damaged>;

    fn words(&self) -> Vec<i32> {
        let mut out = Vec::new();
        self.write(&mut out);
        out
    }

    /// Reads one value that takes up all the words.
    fn from_words(words: &[i32]) -> Result<Self, Damaged> {
        let mut input = Reader::new(words);
        let value = Self::read(&mut input)?;
        input.is_empty().then_some(value).ok_or(Damaged)
    }
}

/// Stores a struct field by field. A forgotten field does not compile.
macro_rules! stored {
    ($name:ident { $($field:ident),+ $(,)? }) => {
        impl crate::store::Stored for $name {
            fn write(&self, out: &mut Vec<i32>) {
                let Self { $($field),+ } = self;
                $(crate::store::Stored::write($field, out);)+
            }

            fn read(
                input: &mut crate::store::Reader,
            ) -> Result<Self, crate::store::Damaged> {
                $(let $field = crate::store::Stored::read(input)?;)+
                Ok(Self { $($field),+ })
            }
        }
    };
}
pub(crate) use stored;

/// Stores a choice between two kinds of things with an id.
macro_rules! stored_choice {
    ($name:ident { $first:ident, $second:ident $(, $third:ident $(, $fourth:ident)?)? }) => {
        impl crate::store::Stored for $name {
            fn write(&self, out: &mut Vec<i32>) {
                out.extend(match *self {
                    Self::$first(id) => [0, id],
                    Self::$second(id) => [1, id],
                    $(Self::$third(id) => [2, id], $(Self::$fourth(id) => [3, id],)?)?
                });
            }

            fn read(input: &mut crate::store::Reader) -> Result<Self, crate::store::Damaged> {
                match input.word()? {
                    0 => Ok(Self::$first(input.word()?)),
                    1 => Ok(Self::$second(input.word()?)),
                    $(2 => Ok(Self::$third(input.word()?)), $(3 => Ok(Self::$fourth(input.word()?)),)?)?
                    _ => Err(crate::store::Damaged),
                }
            }
        }
    };
}
pub(crate) use stored_choice;

/// Folded XXH64 over the bytes of the words, lowest byte first.
pub(crate) fn sum_of(words: &[i32]) -> u32 {
    let mut bytes = Vec::with_capacity(words.len() * 4);
    for word in words {
        bytes.extend_from_slice(&word.to_le_bytes());
    }
    fold(xxh64(&bytes, 0))
}

impl Stored for i32 {
    fn write(&self, out: &mut Vec<i32>) {
        out.push(*self);
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        input.word()
    }
}

impl Stored for u32 {
    fn write(&self, out: &mut Vec<i32>) {
        out.push(self.cast_signed());
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        Ok(input.word()?.cast_unsigned())
    }
}

/// Lower word first.
impl Stored for u64 {
    fn write(&self, out: &mut Vec<i32>) {
        (*self as u32).write(out);
        ((*self >> 32) as u32).write(out);
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        let (low, high) = (u32::read(input)?, u32::read(input)?);
        Ok(u64::from(high) << 32 | u64::from(low))
    }
}

/// Always 32 bits, whatever the machine.
impl Stored for usize {
    fn write(&self, out: &mut Vec<i32>) {
        let value = u32::try_from(*self);
        value
            .expect("numbers of the state fit into 32 bits")
            .write(out);
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        usize::try_from(u32::read(input)?).map_err(|_| Damaged)
    }
}

impl Stored for bool {
    fn write(&self, out: &mut Vec<i32>) {
        out.push(i32::from(*self));
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        match input.word()? {
            0 => Ok(false),
            1 => Ok(true),
            _ => Err(Damaged),
        }
    }
}

impl<T: Stored> Stored for Option<T> {
    fn write(&self, out: &mut Vec<i32>) {
        self.is_some().write(out);
        if let Some(value) = self {
            value.write(out);
        }
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        bool::read(input)?.then(|| T::read(input)).transpose()
    }
}

impl<T: Stored> Stored for Vec<T> {
    fn write(&self, out: &mut Vec<i32>) {
        self.len().write(out);
        for entry in self {
            entry.write(out);
        }
    }

    /// Grows entry by entry, so a wrong length never asks for much memory.
    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        let mut entries = Vec::new();
        for _ in 0..input.length()? {
            entries.push(T::read(input)?);
        }
        Ok(entries)
    }
}

impl<T: Stored, const N: usize> Stored for [T; N] {
    fn write(&self, out: &mut Vec<i32>) {
        for entry in self {
            entry.write(out);
        }
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        let entries: Vec<T> = (0..N).map(|_| T::read(input)).collect::<Result<_, _>>()?;
        entries.try_into().map_err(|_| Damaged)
    }
}

impl<A: Stored, B: Stored> Stored for (A, B) {
    fn write(&self, out: &mut Vec<i32>) {
        self.0.write(out);
        self.1.write(out);
    }

    fn read(input: &mut Reader) -> Result<Self, Damaged> {
        Ok((A::read(input)?, B::read(input)?))
    }
}

stored!(Point { x, y });
