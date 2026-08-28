package com.follow.clash.service;

import com.follow.clash.service.IAckInterface;

interface ICallbackInterface {
    void onResult(in byte[] result, boolean isSuccess, in IAckInterface ack);
}
