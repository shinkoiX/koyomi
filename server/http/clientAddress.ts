import type {Request} from 'express';
import {BlockList, isIP} from 'node:net';

const unknownClientAddress = 'unknown';
let cachedTrustedProxyConfiguration = '';
let cachedTrustedProxyBlockList = new BlockList();

export function getRateLimitClientAddress(request: Request) {
  const socketAddress = normalizeIpAddress(request.socket.remoteAddress);

  if (!isTrustedProxyAddress(socketAddress)) {
    return socketAddress ?? unknownClientAddress;
  }

  return (
    getCloudflareClientAddress(request)
    ?? getForwardedClientAddress(request)
    ?? getRealClientAddress(request)
    ?? socketAddress
    ?? unknownClientAddress
  );
}

function getCloudflareClientAddress(request: Request) {
  return (
    normalizeIpAddress(request.header('cf-connecting-ip'))
    ?? normalizeIpAddress(request.header('true-client-ip'))
  );
}

function getForwardedClientAddress(request: Request) {
  for (const entry of request.header('x-forwarded-for')?.split(',') ?? []) {
    const address = normalizeIpAddress(entry);

    if (address) {
      return address;
    }
  }

  return null;
}

function getRealClientAddress(request: Request) {
  return normalizeIpAddress(request.header('x-real-ip'));
}

function normalizeIpAddress(value: string | undefined) {
  if (!value) {
    return null;
  }

  const trimmedValue = value.trim().replace(/^"|"$/g, '');
  const bracketedAddressMatch = /^\[([^\]]+)](?::\d+)?$/.exec(trimmedValue);
  const candidate = bracketedAddressMatch?.[1] ?? removeIpv4Port(trimmedValue);
  const mappedIpv4Match = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(candidate);
  const address = mappedIpv4Match?.[1] ?? candidate;

  return isIP(address) ? address : null;
}

function removeIpv4Port(value: string) {
  const ipv4PortMatch = /^(\d+\.\d+\.\d+\.\d+):\d+$/.exec(value);
  return ipv4PortMatch?.[1] ?? value;
}

function isTrustedProxyAddress(address: string | null) {
  if (!address) {
    return false;
  }

  return getTrustedProxyBlockList().check(address, isIP(address) === 4 ? 'ipv4' : 'ipv6');
}

function getTrustedProxyBlockList() {
  const configuration = process.env.KOYOMI_TRUSTED_PROXIES?.trim() ?? '';

  if (configuration === cachedTrustedProxyConfiguration) {
    return cachedTrustedProxyBlockList;
  }

  const blockList = new BlockList();

  for (const entry of configuration.split(',').map((value) => value.trim()).filter(Boolean)) {
    const [address = '', rawPrefixLength] = entry.split('/');
    const addressType = isIP(address);

    if (!addressType) {
      throw new Error(`KOYOMI_TRUSTED_PROXIES contains an invalid IP address: ${entry}`);
    }

    const family = addressType === 4 ? 'ipv4' : 'ipv6';

    if (rawPrefixLength === undefined) {
      blockList.addAddress(address, family);
      continue;
    }

    const prefixLength = Number(rawPrefixLength);
    const maxPrefixLength = addressType === 4 ? 32 : 128;

    if (!Number.isInteger(prefixLength) || prefixLength < 0 || prefixLength > maxPrefixLength) {
      throw new Error(`KOYOMI_TRUSTED_PROXIES contains an invalid CIDR prefix: ${entry}`);
    }

    blockList.addSubnet(address, prefixLength, family);
  }

  cachedTrustedProxyConfiguration = configuration;
  cachedTrustedProxyBlockList = blockList;
  return blockList;
}
