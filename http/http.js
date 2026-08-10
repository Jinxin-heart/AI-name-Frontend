let BASE_URL = "";
if (process.env.NODE_ENV === "development") {
	BASE_URL = "http://127.0.0.1:8000";
} else {
	BASE_URL = "https://www.baidu.com";
}

// 确保 storage 同步完成后再读取 token 的锁
let tokenReady = Promise.resolve();

function waitTokenReady() {
	return new Promise(resolve => {
		if (typeof tokenReady !== 'undefined' && tokenReady) {
			tokenReady = tokenReady.then(resolve);
		} else {
			resolve();
		}
	});
}

const request = (url, options) => {
	// 先等待 storage 写入完成
	return new Promise(async (resolve, reject) => {
		await waitTokenReady();
		const token = uni.getStorageSync("token");
		// console.log('[http] token:', token, 'url:', url);
		uni.request({
			url: BASE_URL + url,
			header: {
				"content-type": "application/json",
				...(token ? { "authorization": "Bearer " + token } : {})
			},
			...options,
			success: (res) => {
				const { statusCode, data } = res;
				if (statusCode == 200) {
					resolve(data);
				} else if (statusCode == 401) {
					uni.removeStorageSync("token");
					uni.removeStorageSync("user");
					console.log('[http] 认证失败，已清除 token');
					reject(new Error("认证失败"));
				} else {
					const error = new Error("请求失败");
					error.statusCode = statusCode;
					error.data = data;
					reject(error);
				}
			},
			fail: () => {
				reject(new Error("服务器请求失败"));
			},
		});
	});
};

const get = (url, data) => {
	let options = { data, method: "GET" };
	return request(url, options);
};

const post = (url, data) => {
	let options = { data, method: "POST" };
	return request(url, options);
};

const generateName = (data) => {
	const url = "/name";
	return post(url, data);
};

const login = (email, password) => {
	let url = "/user/login";
	return post(url, { email, password });
};

const register = (data) => {
	let url = "/user/register";
	return post(url, data);
};

const getEmailCode = (email) => {
	let url = "/user/code";
	return get(url, { email });
};

// 对外暴露的 storage 写入方法，调用后返回 Promise，确保 storage 写入完成
async function setStorageSync(key, value) {
	await waitTokenReady();
	return new Promise(resolve => {
		uni.setStorageSync(key, value);
		// 短延时确保 storage 同步完成
		setTimeout(() => {
			tokenReady = Promise.resolve();
			resolve();
		}, 50);
	});
}

// 覆盖默认的 setStorageSync，在 http.js 里用这个
window.__setStorageSync = setStorageSync;

export default {
	request,
	get,
	post,
	login,
	register,
	getEmailCode,
	generateName,
	setStorageSync: setStorageSync
};
